import type { createClient } from '@campuz360/auth/server';
import type { Permission } from '@campuz360/contracts';

export const PENDING_APPROVAL_STATUSES = ['pending', 'advisor_approved'] as const;

export type PendingApprovalsClient = Awaited<ReturnType<typeof createClient>>;

export function canViewPendingApprovals(permissions: readonly Permission[]): boolean {
  return permissions.includes('flow.leave.approve') || permissions.includes('flow.admin');
}

export async function getPendingApprovalsCount(
  supabase: PendingApprovalsClient,
  permissions: readonly Permission[],
): Promise<number | null> {
  if (!canViewPendingApprovals(permissions)) {
    return null;
  }

  const { count, error } = await supabase
    .from('flow_requests')
    .select('*', { count: 'exact', head: true })
    .in('status', [...PENDING_APPROVAL_STATUSES]);

  if (error) {
    return null;
  }

  return count ?? 0;
}
