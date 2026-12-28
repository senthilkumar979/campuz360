import { describe, expect, it, vi } from 'vitest';
import { getDashboardProfile } from './dashboard-profile';
import type { DashboardClient } from './dashboard-client';

function mockProfile(result: { data: unknown; error: unknown }) {
  const maybeSingle = vi.fn().mockResolvedValue(result);
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  return { supabase: { from } as unknown as DashboardClient, from, eq };
}

describe('getDashboardProfile', () => {
  it('returns the Nexus display name', async () => {
    const { supabase, from, eq } = mockProfile({
      data: { display_name: 'Ines Costa', email: 'demo09@campuz360.test' },
      error: null,
    });
    await expect(getDashboardProfile(supabase, 'user-9', 'fallback@campuz360.test')).resolves.toEqual({
      displayName: 'Ines Costa',
      email: 'demo09@campuz360.test',
    });
    expect(from).toHaveBeenCalledWith('profiles');
    expect(eq).toHaveBeenCalledWith('id', 'user-9');
  });

  it('falls back to the session email when the profile query fails', async () => {
    const { supabase } = mockProfile({ data: null, error: new Error('query failed') });
    await expect(getDashboardProfile(supabase, 'user-9', 'demo09@campuz360.test')).resolves.toEqual({
      displayName: 'demo09@campuz360.test',
      email: 'demo09@campuz360.test',
    });
  });
});
