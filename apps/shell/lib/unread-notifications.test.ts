import { describe, expect, it, vi } from 'vitest';
import { getUnreadNotificationCount } from './unread-notifications';

function mockSupabase(result: { count: number | null; error: unknown }) {
  const secondEq = vi.fn().mockResolvedValue(result);
  const firstEq = vi.fn().mockReturnValue({ eq: secondEq });
  const select = vi.fn().mockReturnValue({ eq: firstEq });
  const from = vi.fn().mockReturnValue({ select });

  return {
    supabase: { from } as unknown as Parameters<typeof getUnreadNotificationCount>[0],
    from,
    select,
    firstEq,
    secondEq,
  };
}

describe('getUnreadNotificationCount', () => {
  it('returns a non-zero unread count', async () => {
    const { supabase } = mockSupabase({ count: 7, error: null });

    await expect(getUnreadNotificationCount(supabase, 'user-1')).resolves.toBe(7);
  });

  it('returns 0 when the unread count is null', async () => {
    const { supabase } = mockSupabase({ count: null, error: null });

    await expect(getUnreadNotificationCount(supabase, 'user-1')).resolves.toBe(0);
  });

  it('returns 0 when the query returns an error', async () => {
    const { supabase } = mockSupabase({ count: null, error: new Error('query failed') });

    await expect(getUnreadNotificationCount(supabase, 'user-1')).resolves.toBe(0);
  });
});
