import type { Permission } from '@campuz360/contracts';
import { hasAnyPermission, type DashboardClient } from './dashboard-client';

export const OPEN_MAINTENANCE_STATUSES = ['open', 'in_progress'] as const;

export interface DashboardHousing {
  id: string;
  start_date: string;
  room: string;
  building: string;
}

export function canViewHousing(permissions: readonly Permission[]) {
  return hasAnyPermission(permissions, ['residence.access']);
}

export function canViewMaintenanceQueue(permissions: readonly Permission[]) {
  return hasAnyPermission(permissions, ['residence.maintenance', 'residence.admin']);
}

export async function getMyHousing(
  supabase: DashboardClient,
  userId: string,
  permissions: readonly Permission[],
): Promise<DashboardHousing | null> {
  if (!canViewHousing(permissions)) return null;
  const { data, error } = await supabase
    .from('residence_allocations')
    .select('id, start_date, residence_rooms(room_number, residence_buildings(name))')
    .eq('resident_id', userId)
    .is('end_date', null)
    .order('start_date', { ascending: false })
    .limit(1);
  if (error || !data?.[0]) return null;
  return toHousing(data[0]);
}

export async function getOpenMaintenanceCount(
  supabase: DashboardClient,
  permissions: readonly Permission[],
): Promise<number | null> {
  if (!canViewMaintenanceQueue(permissions)) return null;
  const { count, error } = await supabase
    .from('residence_maintenance')
    .select('*', { count: 'exact', head: true })
    .in('status', [...OPEN_MAINTENANCE_STATUSES]);
  if (error) return null;
  return count ?? 0;
}

function toHousing(row: {
  id: string;
  start_date: string;
  residence_rooms:
    | { room_number: string; residence_buildings: { name: string } | { name: string }[] | null }
    | { room_number: string; residence_buildings: { name: string } | { name: string }[] | null }[]
    | null;
}): DashboardHousing | null {
  const room = Array.isArray(row.residence_rooms) ? row.residence_rooms[0] : row.residence_rooms;
  if (!room) return null;
  const building = Array.isArray(room.residence_buildings) ? room.residence_buildings[0] : room.residence_buildings;
  return {
    id: row.id,
    start_date: row.start_date,
    room: room.room_number,
    building: building?.name ?? 'Campus housing',
  };
}
