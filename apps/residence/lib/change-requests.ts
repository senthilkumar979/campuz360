import type { Permission } from '@campuz360/contracts';
import { z } from 'zod';

export type ChangeRequestDecision = 'approve' | 'reject';
export type ChangeRequestStatus = 'pending' | 'approved' | 'rejected';
export type ChangeRequestFilter = 'pending' | 'all';

export const changeRequestDecisionSchema = z.object({
  requestId: z.string().uuid(),
  decision: z.enum(['approve', 'reject']),
});

export function canDecideRoomChange(permissions: readonly Permission[]): boolean {
  return permissions.includes('residence.admin');
}

export function resolveChangeRequestStatus(
  currentStatus: string,
  decision: string,
): Exclude<ChangeRequestStatus, 'pending'> | null {
  if (currentStatus !== 'pending') return null;
  if (decision === 'approve') return 'approved';
  if (decision === 'reject') return 'rejected';
  return null;
}

export function parseChangeRequestFilter(value?: string): ChangeRequestFilter {
  return value === 'all' ? 'all' : 'pending';
}

export function changeRequestBadgeTone(status: string): 'warn' | 'success' | 'accent' | 'default' {
  if (status === 'approved') return 'success';
  if (status === 'rejected') return 'accent';
  if (status === 'pending') return 'warn';
  return 'default';
}
