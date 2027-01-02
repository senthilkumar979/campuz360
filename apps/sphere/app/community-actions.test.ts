import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMUNITY_ID, USER_ID, fd, makeChain } from './test-helpers';

const { revalidatePathMock, getUserMock, userHasPermissionMock, createClientMock } = vi.hoisted(
  () => ({
    revalidatePathMock: vi.fn(),
    getUserMock: vi.fn(),
    userHasPermissionMock: vi.fn(),
    createClientMock: vi.fn(),
  }),
);

vi.mock('next/cache', () => ({ revalidatePath: revalidatePathMock }));
vi.mock('@campuz360/auth/server', () => ({
  getUser: getUserMock,
  userHasPermission: userHasPermissionMock,
  getUserPermissions: vi.fn().mockResolvedValue([]),
  createClient: createClientMock,
}));

import { createCommunityAction, joinCommunityAction } from './actions';

describe('createCommunityAction & joinCommunityAction (SPH-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({ id: USER_ID });
    userHasPermissionMock.mockResolvedValue(true);
  });

  it('rejects unauthenticated and unauthorized calls', async () => {
    getUserMock.mockResolvedValue(null);
    expect(await createCommunityAction(fd({ name: 'Robotics' }))).toEqual({ ok: false, title: 'Sign in required' });
    expect(await joinCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({ ok: false, title: 'Sign in required' });
    expect(createClientMock).not.toHaveBeenCalled();

    getUserMock.mockResolvedValue({ id: USER_ID });
    userHasPermissionMock.mockResolvedValue(false);
    expect(await createCommunityAction(fd({ name: 'Robotics' }))).toEqual({
      ok: false,
      title: 'Could not create community',
      description: 'You do not have permission to create communities.',
    });
    expect(await joinCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({
      ok: false,
      title: 'Could not join community',
      description: 'You do not have permission to join communities.',
    });
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('validates invalid, whitespace, duplicate, privilege, and membership errors', async () => {
    const shortMsg = 'Community name must be at least 3 characters.';
    expect(await createCommunityAction(fd({ name: 'ab' }))).toEqual({ ok: false, title: 'Could not create community', description: shortMsg });
    expect(await createCommunityAction(fd({ name: '   ' }))).toEqual({ ok: false, title: 'Could not create community', description: shortMsg });

    createClientMock.mockResolvedValue({
      from: vi.fn(() => ({ insert: vi.fn(() => makeChain({ data: null, error: { code: '23505' } })) })),
    });
    expect(await createCommunityAction(fd({ name: 'Robotics' }))).toEqual({
      ok: false,
      title: 'Could not create community',
      description: 'A community with this name already exists.',
    });

    createClientMock.mockResolvedValue({
      from: vi.fn(() => ({
        insert: vi.fn(() => makeChain({ data: null, error: { code: '42501', message: 'permission denied for table sphere_communities' } })),
      })),
    });
    expect(await createCommunityAction(fd({ name: 'Robotics' }))).toEqual({
      ok: false,
      title: 'Could not create community',
      description: 'Database access is not configured for this action. Please contact an administrator.',
    });

    createClientMock.mockResolvedValue({
      from: vi.fn((table: string) => ({
        insert: vi.fn(() =>
          table === 'sphere_communities' ? makeChain({ data: { id: COMMUNITY_ID }, error: null }) : makeChain({ error: { code: '42501' } }),
        ),
      })),
    });
    expect(await createCommunityAction(fd({ name: 'Robotics' }))).toEqual({
      ok: false,
      title: 'Could not finish community setup',
      description: 'Community was created, but adding you as moderator was blocked.',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/sphere');
  });

  it('enforces server-side visibility and reports duplicate/missing join errors', async () => {
    expect(await joinCommunityAction(fd({ communityId: 'bad-id' }))).toEqual({
      ok: false,
      title: 'Could not join community',
      description: 'Invalid community identifier.',
    });

    const insertMock = vi.fn(() => makeChain({ error: null }));
    createClientMock.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'sphere_communities') {
          return { select: vi.fn(() => makeChain({ data: { id: COMMUNITY_ID, is_private: true }, error: null })) };
        }
        return { select: vi.fn(() => makeChain({ data: null, error: null })), insert: insertMock };
      }),
    });
    const res = await joinCommunityAction(fd({ communityId: COMMUNITY_ID, isPrivate: 'false' }));
    expect(insertMock).toHaveBeenCalledWith({
      community_id: COMMUNITY_ID,
      user_id: USER_ID,
      role: 'member',
      status: 'pending',
    });
    expect(res).toMatchObject({ ok: true, title: 'Join request sent', tone: 'warning' });

    createClientMock.mockResolvedValue({
      from: vi.fn((table: string) => ({
        select: vi.fn(() =>
          makeChain(
            table === 'sphere_communities'
              ? { data: { id: COMMUNITY_ID, is_private: false }, error: null }
              : { data: { status: 'active' }, error: null },
          ),
        ),
      })),
    });
    expect(await joinCommunityAction(fd({ communityId: COMMUNITY_ID }))).toEqual({
      ok: false,
      title: 'Could not join community',
      description: 'You are already a member of this community.',
    });
  });

  it('allows inactive former members to rejoin public (active) or private (pending) communities', async () => {
    const updateMock = vi.fn(() => makeChain({ data: { id: 'm-1' }, error: null }));
    createClientMock.mockResolvedValue({
      from: vi.fn((table: string) =>
        table === 'sphere_communities'
          ? { select: vi.fn(() => makeChain({ data: { id: COMMUNITY_ID, is_private: true }, error: null })) }
          : { select: vi.fn(() => makeChain({ data: { id: 'm-1', status: 'inactive' }, error: null })), update: updateMock },
      ),
    });
    const res = await joinCommunityAction(fd({ communityId: COMMUNITY_ID }));
    expect(updateMock).toHaveBeenCalledWith({ status: 'pending', role: 'member' });
    expect(res).toMatchObject({ ok: true, title: 'Join request sent', tone: 'warning' });
  });
});
