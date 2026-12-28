import { describe, expect, it, vi } from 'vitest';
import type { DashboardClient } from './dashboard-client';
import { canViewMyLeave, getMyOpenLeave, getMyOpenLeaveCount, OPEN_LEAVE_STATUSES } from './dashboard-leave';

function mockLeave(result: { data: unknown; error: unknown }) {
  const limit = vi.fn().mockResolvedValue(result);
  const order = vi.fn().mockReturnValue({ limit });
  const inFn = vi.fn().mockReturnValue({ order });
  const eq = vi.fn().mockReturnValue({ in: inFn });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  return { supabase: { from } as unknown as DashboardClient, from, inFn };
}

describe('getMyOpenLeave', () => {
  it('skips the query without flow.access', async () => {
    const { supabase, from } = mockLeave({ data: [], error: null });
    await expect(getMyOpenLeave(supabase, 'user-9', ['connect.access'])).resolves.toEqual([]);
    expect(from).not.toHaveBeenCalled();
    expect(canViewMyLeave(['connect.access'])).toBe(false);
  });

  it('returns open leave for the signed-in requester', async () => {
    const rows = [{ id: 'r1', date_from: '2026-03-16', date_to: '2026-03-17', reason: 'Conference', status: 'pending' }];
    const { supabase, from, inFn } = mockLeave({ data: rows, error: null });
    await expect(getMyOpenLeave(supabase, 'user-9', ['flow.access'])).resolves.toEqual(rows);
    expect(from).toHaveBeenCalledWith('flow_requests');
    expect(inFn).toHaveBeenCalledWith('status', [...OPEN_LEAVE_STATUSES]);
  });

  it('returns an empty list when the query fails', async () => {
    const { supabase } = mockLeave({ data: null, error: new Error('query failed') });
    await expect(getMyOpenLeave(supabase, 'user-9', ['flow.access'])).resolves.toEqual([]);
  });
});

describe('getMyOpenLeaveCount', () => {
  it('returns 0 without flow.access', async () => {
    const inFn = vi.fn();
    const from = vi.fn();
    const supabase = { from } as unknown as DashboardClient;
    await expect(getMyOpenLeaveCount(supabase, 'user-9', ['connect.access'])).resolves.toBe(0);
    expect(from).not.toHaveBeenCalled();
    expect(inFn).not.toHaveBeenCalled();
  });

  it('returns the open leave count', async () => {
    const inFn = vi.fn().mockResolvedValue({ count: 4, error: null });
    const eq = vi.fn().mockReturnValue({ in: inFn });
    const select = vi.fn().mockReturnValue({ eq });
    const from = vi.fn().mockReturnValue({ select });
    const supabase = { from } as unknown as DashboardClient;
    await expect(getMyOpenLeaveCount(supabase, 'user-9', ['flow.access'])).resolves.toBe(4);
  });

  it('returns 0 when the count query fails', async () => {
    const inFn = vi.fn().mockResolvedValue({ count: null, error: new Error('query failed') });
    const eq = vi.fn().mockReturnValue({ in: inFn });
    const select = vi.fn().mockReturnValue({ eq });
    const from = vi.fn().mockReturnValue({ select });
    const supabase = { from } as unknown as DashboardClient;
    await expect(getMyOpenLeaveCount(supabase, 'user-9', ['flow.access'])).resolves.toBe(0);
  });
});
