import type { Permission } from '@campuz360/contracts';

export function canManageEvent(
  event: { organizer_id: string } | null | undefined,
  userId: string,
  permissions: readonly Permission[],
): boolean {
  if (!event) return false;
  return event.organizer_id === userId || permissions.includes('pulse.admin');
}
