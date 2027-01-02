import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMUNITY_ID, POST_ID, USER_ID, fd, makeChain } from './test-helpers';

const REPORT_ID = '55555555-5555-4555-8555-555555555555';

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

import type { createClient } from '@campuz360/auth/server';
import { hasModeratorAccess } from '../lib/action-guards';
import { loadCommunityReports } from '../lib/sphere-reports';
import { reportPostAction } from './actions';

describe('SPH-05 reportPostAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({ id: USER_ID });
    userHasPermissionMock.mockResolvedValue(true);
  });

  it('rejects unauthenticated, invalid input, and unauthorized calls', async () => {
    getUserMock.mockResolvedValue(null);
    expect(await reportPostAction(fd({ postId: POST_ID, reason: 'spam' }))).toEqual({
      ok: false,
      title: 'Sign in required',
    });
    expect(createClientMock).not.toHaveBeenCalled();

    getUserMock.mockResolvedValue({ id: USER_ID });
    expect(await reportPostAction(fd({ postId: 'not-a-uuid', reason: 'spam' }))).toEqual({
      ok: false,
      title: 'Could not send report',
      description: 'Invalid post identifier.',
    });

    expect(await reportPostAction(fd({ postId: POST_ID, reason: '   ' }))).toEqual({
      ok: false,
      title: 'Could not send report',
      description: 'Provide a reason between 1 and 500 characters.',
    });

    expect(await reportPostAction(fd({ postId: POST_ID, reason: 'x'.repeat(501) }))).toEqual({
      ok: false,
      title: 'Could not send report',
      description: 'Provide a reason between 1 and 500 characters.',
    });

    userHasPermissionMock.mockResolvedValue(false);
    expect(await reportPostAction(fd({ postId: POST_ID, reason: 'spam' }))).toEqual({
      ok: false,
      title: 'Could not send report',
      description: 'You do not have permission to report posts.',
    });
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('blocks reporting posts that do not exist or are hidden by RLS', async () => {
    const insertMock = vi.fn();
    createClientMock.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'sphere_posts') {
          return { select: vi.fn(() => makeChain({ data: null, error: null })) };
        }
        return { insert: insertMock };
      }),
    });

    expect(await reportPostAction(fd({ postId: POST_ID, reason: 'spam' }))).toEqual({
      ok: false,
      title: 'Could not send report',
      description: 'Post not found or not visible to you.',
    });
    expect(insertMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('maps RLS insert errors on sphere_reports', async () => {
    createClientMock.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'sphere_posts') {
          return {
            select: vi.fn(() =>
              makeChain({ data: { id: POST_ID, community_id: COMMUNITY_ID }, error: null }),
            ),
          };
        }
        return { insert: vi.fn(() => makeChain({ data: null, error: { code: '42501' } })) };
      }),
    });

    expect(await reportPostAction(fd({ postId: POST_ID, reason: 'abuse' }))).toEqual({
      ok: false,
      title: 'Could not send report',
      description: 'You do not have permission to report this post.',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('inserts sphere_reports with reporter_id and revalidates the community page', async () => {
    const insertMock = vi.fn(() => makeChain({ data: null, error: null }));
    createClientMock.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === 'sphere_posts') {
          return {
            select: vi.fn(() =>
              makeChain({ data: { id: POST_ID, community_id: COMMUNITY_ID }, error: null }),
            ),
          };
        }
        return { insert: insertMock };
      }),
    });

    expect(await reportPostAction(fd({ postId: POST_ID }))).toEqual({
      ok: true,
      title: 'Report received',
      tone: 'info',
      description: 'Moderators will review this post.',
    });
    expect(insertMock).toHaveBeenCalledWith({
      post_id: POST_ID,
      reporter_id: USER_ID,
      reason: 'spam',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith(`/sphere/communities/${COMMUNITY_ID}`);
  });
});

describe('SPH-05 loadCommunityReports and moderator access', () => {
  it('scopes reports to the community and throws on DB/RLS error', async () => {
    const row = {
      id: REPORT_ID,
      post_id: POST_ID,
      reporter_id: USER_ID,
      reason: 'spam',
      created_at: '2027-01-01T12:00:00Z',
      profiles: { display_name: 'Alice' },
      sphere_posts: { id: POST_ID, title: 'Flagged post', community_id: COMMUNITY_ID },
    };
    const orderMock = vi.fn().mockResolvedValue({ data: [row], error: null });
    const eqMock = vi.fn(() => ({ order: orderMock }));
    const selectMock = vi.fn(() => ({ eq: eqMock }));
    const supabase = { from: vi.fn(() => ({ select: selectMock })) } as unknown as Awaited<
      ReturnType<typeof createClient>
    >;

    const reports = await loadCommunityReports(supabase, COMMUNITY_ID);
    expect(reports).toEqual([row]);
    expect(eqMock).toHaveBeenCalledWith('sphere_posts.community_id', COMMUNITY_ID);
    expect(orderMock).toHaveBeenCalledWith('created_at', { ascending: false });

    const errorSupabase = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            order: vi.fn().mockResolvedValue({ data: null, error: { code: '42501' } }),
          })),
        })),
      })),
    } as unknown as Awaited<ReturnType<typeof createClient>>;
    await expect(loadCommunityReports(errorSupabase, COMMUNITY_ID)).rejects.toThrow(
      'Could not load community reports.',
    );
  });

  it('grants inbox access only to global mods/admins or active community moderators', () => {
    expect(hasModeratorAccess('moderator', 'active', ['sphere.access'])).toBe(true);
    expect(hasModeratorAccess('member', 'active', ['sphere.moderate'])).toBe(true);
    expect(hasModeratorAccess(null, null, ['sphere.admin'])).toBe(true);

    expect(hasModeratorAccess('member', 'active', ['sphere.access'])).toBe(false);
    expect(hasModeratorAccess('moderator', 'pending', ['sphere.access'])).toBe(false);
    expect(hasModeratorAccess('moderator', 'rejected', ['sphere.access'])).toBe(false);
    expect(hasModeratorAccess(null, null, ['sphere.access'])).toBe(false);
  });
});
