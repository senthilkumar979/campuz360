import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMUNITY_ID, USER_ID, fd } from './test-helpers';

const OTHER_USER_ID = '44444444-4444-4444-8444-444444444444';
const { revalidatePathMock, getUserMock, userHasPermissionMock, createClientMock } = vi.hoisted(() => ({
  revalidatePathMock: vi.fn(),
  getUserMock: vi.fn(),
  userHasPermissionMock: vi.fn(),
  createClientMock: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: revalidatePathMock }));
vi.mock('@campuz360/auth/server', () => ({
  getUser: getUserMock,
  userHasPermission: userHasPermissionMock,
  getUserPermissions: vi.fn().mockResolvedValue([]),
  createClient: createClientMock,
}));

import { leaveCommunityAction } from './actions';

type QueryResult = { data?: unknown; count?: number | null; error?: { code?: string; message?: string } | null };

function makeQuery(result: QueryResult) {
  const chain: Record<string, unknown> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.neq = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(result);
  chain.maybeSingle = vi.fn().mockResolvedValue(result);
  chain.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return chain;
}

function mockClient(opts: { community?: QueryResult; membership?: QueryResult; otherMods?: QueryResult; deleted?: QueryResult } = {}) {
  const deleteMock = vi.fn(() => makeQuery(opts.deleted ?? { data: [{ id: 'm-1' }], error: null }));
  let membershipSelects = 0;
  const community = opts.community ?? { data: { id: COMMUNITY_ID, name: 'Robotics', created_by: OTHER_USER_ID }, error: null };
  const membership = opts.membership ?? { data: { id: 'm-1', role: 'member', status: 'active' }, error: null };
  createClientMock.mockResolvedValue({
    from: vi.fn((table: string) =>
      table === 'sphere_communities'
        ? { select: vi.fn(() => makeQuery(community)) }
        : {
            select: vi.fn(() => makeQuery(++membershipSelects === 1 ? membership : (opts.otherMods ?? { count: 0, error: null }))),
            delete: deleteMock,
          },
    ),
  });
  return { deleteMock };
}

describe('leaveCommunityAction (SPH-04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({ id: USER_ID });
    userHasPermissionMock.mockResolvedValue(true);
  });

  it('rejects unauthenticated, unauthorized, and invalid requests', async () => {
    getUserMock.mockResolvedValue(null);
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({ ok: false, title: 'Sign in required' });
    expect(createClientMock).not.toHaveBeenCalled();

    getUserMock.mockResolvedValue({ id: USER_ID });
    expect(await leaveCommunityAction(fd({ communityId: 'bad-id' }))).toEqual({
      ok: false, title: 'Could not leave community', description: 'Invalid community identifier.',
    });

    userHasPermissionMock.mockResolvedValue(false);
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({
      ok: false, title: 'Could not leave community', description: 'You do not have permission to leave this community.',
    });
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('blocks missing community, non-members, pending, and rejected memberships', async () => {
    mockClient({ community: { data: null, error: null } });
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({
      ok: false, title: 'Could not leave community', description: 'That community could not be found.',
    });

    for (const status of [null, 'pending', 'rejected'] as const) {
      const { deleteMock } = mockClient({ membership: { data: status ? { id: 'm-1', role: 'member', status } : null, error: null } });
      expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({
        ok: false, title: 'Could not leave community', description: 'You are not an active member of this community.',
      });
      expect(deleteMock).not.toHaveBeenCalled();
    }
  });

  it('blocks creator and sole moderator with clear transfer-required errors', async () => {
    const creator = mockClient({ community: { data: { id: COMMUNITY_ID, name: 'Robotics', created_by: USER_ID }, error: null } });
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({
      ok: false, title: 'Could not leave community', description: 'You created this community. Transfer ownership before leaving.',
    });
    expect(creator.deleteMock).not.toHaveBeenCalled();

    const soleMod = mockClient({ membership: { data: { id: 'm-1', role: 'moderator', status: 'active' }, error: null }, otherMods: { count: 0, error: null } });
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({
      ok: false, title: 'Could not leave community', description: 'You are the only moderator. Assign or transfer moderator duties before leaving.',
    });
    expect(soleMod.deleteMock).not.toHaveBeenCalled();
  });

  it('allows active members and non-sole moderators to leave and handles 0-row RLS blocks', async () => {
    const member = mockClient();
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({ ok: true, title: 'Left community', description: 'Robotics' });
    expect(member.deleteMock).toHaveBeenCalledTimes(1);
    expect(revalidatePathMock).toHaveBeenCalledWith('/sphere');
    expect(revalidatePathMock).toHaveBeenCalledWith(`/sphere/communities/${COMMUNITY_ID}`);

    const coMod = mockClient({ membership: { data: { id: 'm-1', role: 'moderator', status: 'active' }, error: null }, otherMods: { count: 1, error: null } });
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({ ok: true, title: 'Left community', description: 'Robotics' });
    expect(coMod.deleteMock).toHaveBeenCalledTimes(1);

    mockClient({ deleted: { data: [], error: null } });
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({
      ok: false,
      title: 'Could not leave community',
      description: 'Your membership could not be removed. Transfer ownership or moderator duties first, or refresh and try again.',
    });
  });

  it('maps database errors returned on delete', async () => {
    mockClient({ deleted: { data: null, error: { code: '42501', message: 'permission denied for table sphere_memberships' } } });
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({
      ok: false,
      title: 'Could not leave community',
      description: 'Database access is not configured for this action. Please contact an administrator.',
    });
  });
});
