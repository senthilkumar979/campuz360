import type { Permission } from '@campuz360/contracts';
import { hasAnyPermission, type DashboardClient } from './dashboard-client';

export const EVENT_LIMIT = 3;

export interface DashboardEvent {
  id: string;
  title: string;
  location: string;
  starts_at: string;
  ends_at: string;
  registration?: string;
}

export function canViewEvents(permissions: readonly Permission[]) {
  return hasAnyPermission(permissions, ['pulse.access']);
}

export function canViewOrganizedEvents(permissions: readonly Permission[]) {
  return hasAnyPermission(permissions, ['pulse.organize', 'pulse.admin']);
}

export async function getUpcomingEvents(
  supabase: DashboardClient,
  permissions: readonly Permission[],
  now = new Date(),
): Promise<DashboardEvent[]> {
  if (!canViewEvents(permissions)) return [];
  const { data, error } = await supabase
    .from('pulse_events')
    .select('id, title, location, starts_at, ends_at')
    .gte('ends_at', now.toISOString())
    .order('starts_at', { ascending: true })
    .limit(EVENT_LIMIT);
  if (error || !data) return [];
  return data as DashboardEvent[];
}

export async function getMyUpcomingRegistrations(
  supabase: DashboardClient,
  userId: string,
  permissions: readonly Permission[],
  now = new Date(),
): Promise<DashboardEvent[]> {
  if (!canViewEvents(permissions)) return [];
  const { data, error } = await supabase
    .from('pulse_registrations')
    .select('status, pulse_events(id, title, location, starts_at, ends_at)')
    .eq('user_id', userId)
    .in('status', ['registered', 'waitlisted']);
  if (error || !data) return [];
  return data
    .map((row) => toRegisteredEvent(row))
    .filter((event): event is DashboardEvent => Boolean(event && event.ends_at >= now.toISOString()))
    .sort((left, right) => left.starts_at.localeCompare(right.starts_at))
    .slice(0, EVENT_LIMIT);
}

export async function getOrganizedUpcomingEvents(
  supabase: DashboardClient,
  userId: string,
  permissions: readonly Permission[],
  now = new Date(),
): Promise<DashboardEvent[]> {
  if (!canViewOrganizedEvents(permissions)) return [];
  const { data, error } = await supabase
    .from('pulse_events')
    .select('id, title, location, starts_at, ends_at')
    .eq('organizer_id', userId)
    .gte('ends_at', now.toISOString())
    .order('starts_at', { ascending: true })
    .limit(EVENT_LIMIT);
  if (error || !data) return [];
  return data as DashboardEvent[];
}

function toRegisteredEvent(row: {
  status: string;
  pulse_events: DashboardEvent | DashboardEvent[] | null;
}): DashboardEvent | null {
  const event = Array.isArray(row.pulse_events) ? row.pulse_events[0] : row.pulse_events;
  if (!event) return null;
  return { ...event, registration: row.status };
}
