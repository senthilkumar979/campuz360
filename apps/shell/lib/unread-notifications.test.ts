import { describe, expect, it, vi } from 'vitest';
import {
  getRecentNotifications,
  getUnreadNotificationCount,
  notificationHref,
} from './unread-notifications';

function mockCountSupabase(result: { count: number | null; error: unknown }) {
  const secondEq = vi.fn().mockResolvedValue(result);
  const firstEq = vi.fn().mockReturnValue({ eq: secondEq });
  const select = vi.fn().mockReturnValue({ eq: firstEq });
  const from = vi.fn().mockReturnValue({ select });

  return {
    supabase: { from } as unknown as Parameters<typeof getUnreadNotificationCount>[0],
  };
}

function mockRecentSupabase(result: { data: unknown; error: unknown }) {
  const limit = vi.fn().mockResolvedValue(result);
  const order = vi.fn().mockReturnValue({ limit });
  const eq = vi.fn().mockReturnValue({ order });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });

  return {
    supabase: { from } as unknown as Parameters<typeof getRecentNotifications>[0],
    from,
    select,
    eq,
    order,
    limit,
  };
}

describe('getUnreadNotificationCount', () => {
  it('returns a non-zero unread count', async () => {
    const { supabase } = mockCountSupabase({ count: 7, error: null });

    await expect(getUnreadNotificationCount(supabase, 'user-1')).resolves.toBe(7);
  });

  it('returns 0 when the unread count is null', async () => {
    const { supabase } = mockCountSupabase({ count: null, error: null });

    await expect(getUnreadNotificationCount(supabase, 'user-1')).resolves.toBe(0);
  });

  it('returns 0 when the query returns an error', async () => {
    const { supabase } = mockCountSupabase({ count: null, error: new Error('query failed') });

    await expect(getUnreadNotificationCount(supabase, 'user-1')).resolves.toBe(0);
  });
});

describe('getRecentNotifications', () => {
  it('returns the latest notifications for the signed-in user', async () => {
    const items = [
      {
        id: 'n1',
        title: 'Leave updated',
        message: 'Approved',
        link: '/flow',
        is_read: false,
        created_at: '2026-12-27T10:00:00Z',
      },
    ];
    const { supabase, from, select, eq, order, limit } = mockRecentSupabase({
      data: items,
      error: null,
    });

    await expect(getRecentNotifications(supabase, 'user-1')).resolves.toEqual(items);
    expect(from).toHaveBeenCalledWith('connect_notifications');
    expect(select).toHaveBeenCalledWith('id, title, message, link, is_read, created_at');
    expect(eq).toHaveBeenCalledWith('user_id', 'user-1');
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(limit).toHaveBeenCalledWith(5);
  });

  it('returns an empty list when the query fails', async () => {
    const { supabase } = mockRecentSupabase({ data: null, error: new Error('query failed') });

    await expect(getRecentNotifications(supabase, 'user-1')).resolves.toEqual([]);
  });
});

describe('notificationHref', () => {
  it('keeps in-app links and falls back to the inbox', () => {
    expect(notificationHref('/flow/tasks')).toBe('/flow/tasks');
    expect(notificationHref(null)).toBe('/connect/notifications');
    expect(notificationHref('https://example.com')).toBe('/connect/notifications');
  });
});
