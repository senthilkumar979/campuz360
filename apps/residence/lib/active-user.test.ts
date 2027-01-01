import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, getUser } from '@campuz360/auth/server';
import { getActiveResidentUser, isProfileActive } from './active-user';

vi.mock('@campuz360/auth/server', () => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
}));

function mockProfile(result: { data: { is_active: boolean } | null; error: { message: string } | null }) {
  const maybeSingle = vi.fn().mockResolvedValue(result);
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  vi.mocked(createClient).mockResolvedValue({ from } as never);
  return { from, select, eq };
}

describe('isProfileActive', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns true only when profiles.is_active is true', async () => {
    const { from, eq } = mockProfile({ data: { is_active: true }, error: null });
    expect(await isProfileActive('u-1')).toBe(true);
    expect(from).toHaveBeenCalledWith('profiles');
    expect(eq).toHaveBeenCalledWith('id', 'u-1');
  });

  it('returns false for suspended, missing, or errored profile reads', async () => {
    mockProfile({ data: { is_active: false }, error: null });
    expect(await isProfileActive('u-1')).toBe(false);

    mockProfile({ data: null, error: null });
    expect(await isProfileActive('u-1')).toBe(false);

    mockProfile({ data: null, error: { message: 'db error' } });
    expect(await isProfileActive('u-1')).toBe(false);
  });
});

describe('getActiveResidentUser', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns null when unauthenticated without querying profiles', async () => {
    vi.mocked(getUser).mockResolvedValue(null);
    expect(await getActiveResidentUser()).toBeNull();
    expect(createClient).not.toHaveBeenCalled();
  });

  it('returns null when user is suspended', async () => {
    vi.mocked(getUser).mockResolvedValue({ id: 'u-1' } as never);
    mockProfile({ data: { is_active: false }, error: null });
    expect(await getActiveResidentUser()).toBeNull();
  });

  it('returns the user when active', async () => {
    vi.mocked(getUser).mockResolvedValue({ id: 'u-1' } as never);
    mockProfile({ data: { is_active: true }, error: null });
    expect(await getActiveResidentUser()).toEqual({ id: 'u-1' });
  });
});
