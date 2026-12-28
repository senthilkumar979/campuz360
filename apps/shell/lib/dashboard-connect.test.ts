import { describe, expect, it, vi } from 'vitest';
import type { DashboardClient } from './dashboard-client';
import { getLatestAnnouncements } from './dashboard-connect';

function mockAnnouncements(result: { data: unknown; error: unknown }) {
  const limit = vi.fn().mockResolvedValue(result);
  const order = vi.fn().mockReturnValue({ limit });
  const select = vi.fn().mockReturnValue({ order });
  const from = vi.fn().mockReturnValue({ select });
  return { supabase: { from } as unknown as DashboardClient, from };
}

describe('getLatestAnnouncements', () => {
  it('skips the query without connect.access', async () => {
    const { supabase, from } = mockAnnouncements({ data: [], error: null });
    await expect(getLatestAnnouncements(supabase, ['flow.access'])).resolves.toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });

  it('returns plain-text excerpts for the latest notices', async () => {
    const { supabase } = mockAnnouncements({
      data: [
        {
          id: 'a1',
          title: 'Library hours',
          content: '<p>Open until 22:00.</p>',
          audience: 'all',
          published_at: '2026-12-27T20:46:00Z',
        },
      ],
      error: null,
    });
    await expect(getLatestAnnouncements(supabase, ['connect.access'])).resolves.toEqual([
      {
        id: 'a1',
        title: 'Library hours',
        excerpt: 'Open until 22:00.',
        audience: 'all',
        published_at: '2026-12-27T20:46:00Z',
      },
    ]);
  });

  it('returns an empty list when the query fails', async () => {
    const { supabase } = mockAnnouncements({ data: null, error: new Error('query failed') });
    await expect(getLatestAnnouncements(supabase, ['connect.access'])).resolves.toEqual([]);
  });
});
