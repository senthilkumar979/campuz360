import { describe, expect, it, vi } from 'vitest';
import type { Permission } from '@campuz360/contracts';
import {
  PENDING_APPROVAL_STATUSES,
  canViewPendingApprovals,
  getPendingApprovalsCount,
  type PendingApprovalsClient,
} from './pending-approvals';

function createMockSupabase(result: { count: number | null; error: unknown }) {
  const inFn = vi.fn().mockResolvedValue(result);
  const selectFn = vi.fn().mockReturnValue({ in: inFn });
  const fromFn = vi.fn().mockReturnValue({ select: selectFn });
  return {
    client: { from: fromFn } as unknown as PendingApprovalsClient,
    fromFn,
    selectFn,
    inFn,
  };
}

describe('canViewPendingApprovals', () => {
  it('returns false when user has no permissions', () => {
    expect(canViewPendingApprovals([])).toBe(false);
  });

  it('returns false for requester-only and unrelated permissions', () => {
    const permissions: Permission[] = [
      'nexus.access',
      'flow.access',
      'flow.leave.submit',
      'connect.admin',
    ];
    expect(canViewPendingApprovals(permissions)).toBe(false);
  });

  it('returns true for flow.leave.approve', () => {
    expect(canViewPendingApprovals(['flow.access', 'flow.leave.approve'])).toBe(true);
  });

  it('returns true for flow.admin', () => {
    expect(canViewPendingApprovals(['flow.admin'])).toBe(true);
  });

  it('returns true when user has both permissions', () => {
    expect(canViewPendingApprovals(['flow.leave.approve', 'flow.admin'])).toBe(true);
  });
});

describe('getPendingApprovalsCount', () => {
  it('returns null without querying flow_requests when user lacks approval permissions', async () => {
    const { client, fromFn } = createMockSupabase({ count: 5, error: null });

    const count = await getPendingApprovalsCount(client, ['flow.access', 'flow.leave.submit']);

    expect(count).toBeNull();
    expect(fromFn).not.toHaveBeenCalled();
  });

  it('queries flow_requests with /flow/tasks statuses for flow.leave.approve', async () => {
    const { client, fromFn, selectFn, inFn } = createMockSupabase({ count: 3, error: null });

    const count = await getPendingApprovalsCount(client, ['flow.leave.approve']);

    expect(count).toBe(3);
    expect(fromFn).toHaveBeenCalledWith('flow_requests');
    expect(selectFn).toHaveBeenCalledWith('*', { count: 'exact', head: true });
    expect(inFn).toHaveBeenCalledWith('status', [...PENDING_APPROVAL_STATUSES]);
  });

  it('queries flow_requests with /flow/tasks statuses for flow.admin', async () => {
    const { client, inFn } = createMockSupabase({ count: 7, error: null });

    const count = await getPendingApprovalsCount(client, ['flow.admin']);

    expect(count).toBe(7);
    expect(inFn).toHaveBeenCalledWith('status', ['pending', 'advisor_approved']);
  });

  it('returns 0 when query succeeds with null count', async () => {
    const { client } = createMockSupabase({ count: null, error: null });

    const count = await getPendingApprovalsCount(client, ['flow.leave.approve']);

    expect(count).toBe(0);
  });

  it('returns null when query fails', async () => {
    const { client } = createMockSupabase({ count: null, error: new Error('RLS failure') });

    const count = await getPendingApprovalsCount(client, ['flow.admin']);

    expect(count).toBeNull();
  });
});
