import type { Permission } from '@campuz360/contracts';
import { hasAnyPermission, type DashboardClient } from './dashboard-client';

export const OPEN_LEAVE_STATUSES = ['pending', 'advisor_approved'] as const;
export const OPEN_LEAVE_LIMIT = 3;

export interface DashboardLeave {
  id: string;
  date_from: string;
  date_to: string;
  reason: string;
  status: string;
}

export function canViewMyLeave(permissions: readonly Permission[]) {
  return hasAnyPermission(permissions, ['flow.access']);
}

export async function getMyOpenLeave(
  supabase: DashboardClient,
  userId: string,
  permissions: readonly Permission[],
): Promise<DashboardLeave[]> {
  if (!canViewMyLeave(permissions)) return [];
  const { data, error } = await supabase
    .from('flow_requests')
    .select('id, date_from, date_to, reason, status')
    .eq('requester_id', userId)
    .in('status', [...OPEN_LEAVE_STATUSES])
    .order('created_at', { ascending: false })
    .limit(OPEN_LEAVE_LIMIT);
  if (error || !data) return [];
  return data as DashboardLeave[];
}

export async function getMyOpenLeaveCount(
  supabase: DashboardClient,
  userId: string,
  permissions: readonly Permission[],
): Promise<number> {
  if (!canViewMyLeave(permissions)) return 0;
  const { count, error } = await supabase
    .from('flow_requests')
    .select('*', { count: 'exact', head: true })
    .eq('requester_id', userId)
    .in('status', [...OPEN_LEAVE_STATUSES]);
  if (error) return 0;
  return count ?? 0;
}

export function leaveStatusLabel(status: string) {
  if (status === 'pending') return 'Pending advisor';
  if (status === 'advisor_approved') return 'Pending registrar';
  return status.replaceAll('_', ' ');
}
