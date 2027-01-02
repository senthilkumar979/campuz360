import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMUNITY_ID, POST_ID, USER_ID, fd, makeChain } from './test-helpers';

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

import { createPostAction } from './actions';

describe('createPostAction (SPH-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({ id: USER_ID });
    userHasPermissionMock.mockResolvedValue(true);
  });

  it('rejects unauthenticated and unauthorized calls', async () => {
    getUserMock.mockResolvedValue(null);
    expect(await createPostAction(fd({ communityId: COMMUNITY_ID, title: 'Hi', body: 'Hello' }))).toEqual({
      ok: false,
      title: 'Sign in required',
    });
    expect(createClientMock).not.toHaveBeenCalled();

    getUserMock.mockResolvedValue({ id: USER_ID });
    userHasPermissionMock.mockResolvedValue(false);
    expect(await createPostAction(fd({ communityId: COMMUNITY_ID, title: 'Hi', body: 'Hello' }))).toEqual({
      ok: false,
      title: 'Could not publish post',
      description: 'You do not have permission to post in communities.',
    });
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('blocks posts when not an active member and maps post RLS errors', async () => {
    createClientMock.mockResolvedValue({
      from: vi.fn(() => ({ select: vi.fn(() => makeChain({ data: null, error: null })) })),
    });
    expect(
      await createPostAction(fd({ communityId: COMMUNITY_ID, title: 'Update', body: 'Hello world' })),
    ).toEqual({
      ok: false,
      title: 'Could not publish post',
      description: 'Join this community before posting.',
    });

    createClientMock.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'sphere_memberships') {
          return { select: vi.fn(() => makeChain({ data: { status: 'active' }, error: null })) };
        }
        return { insert: vi.fn(() => makeChain({ data: null, error: { code: '42501' } })) };
      }),
    });
    expect(
      await createPostAction(fd({ communityId: COMMUNITY_ID, title: 'Update', body: 'Hello world' })),
    ).toEqual({
      ok: false,
      title: 'Could not publish post',
      description: 'Join this community before posting.',
    });
  });

  it('publishes post and notifies active members when authorized', async () => {
    const rpcMock = vi.fn().mockResolvedValue({ error: null });
    let membershipSelectCalls = 0;
    createClientMock.mockResolvedValue({
      rpc: rpcMock,
      from: vi.fn((table: string) => {
        if (table === 'sphere_memberships') {
          return {
            select: vi.fn(() => {
              membershipSelectCalls += 1;
              return membershipSelectCalls === 1
                ? makeChain({ data: { status: 'active' }, error: null })
                : makeChain({ data: [{ user_id: USER_ID }], error: null });
            }),
          };
        }
        return { insert: vi.fn(() => makeChain({ data: { id: POST_ID }, error: null })) };
      }),
    });
    expect(
      await createPostAction(fd({ communityId: COMMUNITY_ID, title: 'Update', body: 'Hello world' })),
    ).toEqual({ ok: true, title: 'Post published', description: 'Update' });
    expect(rpcMock).toHaveBeenCalledWith('create_notification', {
      p_user_id: USER_ID,
      p_title: 'New community post',
      p_message: 'Update',
      p_link: `/sphere/communities/${COMMUNITY_ID}`,
      p_category: 'system',
    });
  });
});
