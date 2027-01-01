import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMUNITY_ID, POST_ID, USER_ID, fd, makeChain } from './test-helpers';

const MEMBERSHIP_ID = '44444444-4444-4444-8444-444444444444';

const { revalidatePathMock, getUserMock, getUserPermissionsMock, createClientMock } = vi.hoisted(
  () => ({
    revalidatePathMock: vi.fn(),
    getUserMock: vi.fn(),
    getUserPermissionsMock: vi.fn(),
    createClientMock: vi.fn(),
  }),
);

vi.mock('next/cache', () => ({ revalidatePath: revalidatePathMock }));
vi.mock('@campuz360/auth/server', () => ({
  getUser: getUserMock,
  userHasPermission: vi.fn().mockResolvedValue(true),
  getUserPermissions: getUserPermissionsMock,
  createClient: createClientMock,
}));

import { commentAction, decideJoinAction, deletePostAction } from './actions';

describe('SPH-03 membership access controls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({ id: USER_ID });
    getUserPermissionsMock.mockResolvedValue(['sphere.access']);
  });

  it('prevents non-moderators and pending moderators from approving a join request', async () => {
    for (const membership of [
      { role: 'member', status: 'active' },
      { role: 'moderator', status: 'pending' },
      null,
    ]) {
      const updateMock = vi.fn();
      let membershipSelectCalls = 0;
      createClientMock.mockResolvedValue({
        from: vi.fn(() => ({
          select: vi.fn(() => {
            membershipSelectCalls += 1;
            return membershipSelectCalls === 1
              ? makeChain({ data: { community_id: COMMUNITY_ID, status: 'pending' }, error: null })
              : makeChain({ data: membership, error: null });
          }),
          update: updateMock,
        })),
      });

      const result = await decideJoinAction(
        fd({ membershipId: MEMBERSHIP_ID, decision: 'approve' }),
      );
      expect(result).toEqual({
        ok: false,
        title: 'You are not allowed to review this join request.',
      });
      expect(updateMock).not.toHaveBeenCalled();
      expect(revalidatePathMock).not.toHaveBeenCalled();
    }
  });

  it('prevents non-members and pending members from commenting on a post', async () => {
    for (const membership of [null, { status: 'pending' }]) {
      const insertMock = vi.fn();
      createClientMock.mockResolvedValue({
        from: vi.fn((table: string) => {
          if (table === 'sphere_posts') {
            return {
              select: vi.fn(() => makeChain({ data: { community_id: COMMUNITY_ID }, error: null })),
            };
          }
          if (table === 'sphere_memberships') {
            return {
              select: vi.fn(() => makeChain({ data: membership, error: null })),
            };
          }
          return { insert: insertMock };
        }),
      });

      await expect(
        commentAction(fd({ postId: POST_ID, body: 'Hello from outside' })),
      ).rejects.toThrow('An active community membership is required.');
      expect(insertMock).not.toHaveBeenCalled();
      expect(revalidatePathMock).not.toHaveBeenCalled();
    }
  });

  it('reports failure when a non-member tries to delete a post and RLS blocks it', async () => {
    const eqCommunityMock = vi.fn().mockResolvedValue({ count: 0, error: null });
    const eqIdMock = vi.fn(() => ({ eq: eqCommunityMock }));
    const deleteMock = vi.fn(() => ({ eq: eqIdMock }));

    createClientMock.mockResolvedValue({
      from: vi.fn(() => ({ delete: deleteMock })),
    });

    const result = await deletePostAction(fd({ postId: POST_ID, communityId: COMMUNITY_ID }));
    expect(result).toEqual({
      ok: false,
      title: 'Post not found or you are not allowed to delete it.',
    });
    expect(deleteMock).toHaveBeenCalledWith({ count: 'exact' });
    expect(eqIdMock).toHaveBeenCalledWith('id', POST_ID);
    expect(eqCommunityMock).toHaveBeenCalledWith('community_id', COMMUNITY_ID);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});
