import { describe, expect, it, vi } from 'vitest';
import type { DashboardClient } from './dashboard-client';
import { getMyCommunities } from './dashboard-sphere';

function mockCommunities(result: { data: unknown; error: unknown }) {
  const limit = vi.fn().mockResolvedValue(result);
  const statusEq = vi.fn().mockReturnValue({ limit });
  const userEq = vi.fn().mockReturnValue({ eq: statusEq });
  const select = vi.fn().mockReturnValue({ eq: userEq });
  const from = vi.fn().mockReturnValue({ select });
  return { supabase: { from } as unknown as DashboardClient, from };
}

describe('getMyCommunities', () => {
  it('skips the query without sphere.access', async () => {
    const { supabase, from } = mockCommunities({ data: [], error: null });
    await expect(getMyCommunities(supabase, 'user-9', ['flow.access'])).resolves.toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });

  it('returns active memberships', async () => {
    const { supabase } = mockCommunities({
      data: [{ role: 'moderator', sphere_communities: { id: 'c1', name: 'Chess' } }],
      error: null,
    });
    await expect(getMyCommunities(supabase, 'user-9', ['sphere.access'])).resolves.toEqual([
      { id: 'c1', name: 'Chess', role: 'moderator' },
    ]);
  });

  it('returns an empty list when the query fails', async () => {
    const { supabase } = mockCommunities({ data: null, error: new Error('query failed') });
    await expect(getMyCommunities(supabase, 'user-9', ['sphere.access'])).resolves.toEqual([]);
  });
});
