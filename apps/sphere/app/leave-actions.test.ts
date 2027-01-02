import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMUNITY_ID, USER_ID, fd } from './test-helpers';

const OTHER_USER_ID = '44444444-4444-4444-8444-444444444444';
const REQUEST_ID = '55555555-5555-4555-8555-555555555555';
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

import { decideLeaveRequestAction, leaveCommunityAction } from './actions';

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

function mockLeaveClient(opts: {
  community?: QueryResult;
  membership?: QueryResult;
  otherMods?: QueryResult;
  inserted?: QueryResult;
  rpcResult?: QueryResult;
} = {}) {
  const insertMock = vi.fn(() => makeQuery(opts.inserted ?? { data: null, error: null }));
  const rpcMock = vi.fn().mockResolvedValue(opts.rpcResult ?? { data: null, error: null });
  let membershipSelects = 0;
  const community = opts.community ?? { data: { id: COMMUNITY_ID, name: 'Robotics', created_by: OTHER_USER_ID }, error: null };
  const membership = opts.membership ?? { data: { id: 'm-1', role: 'member', status: 'active' }, error: null };
  createClientMock.mockResolvedValue({
    rpc: rpcMock,
    from: vi.fn((table: string) => {
      if (table === 'sphere_communities') return { select: vi.fn(() => makeQuery(community)) };
      if (table === 'sphere_leave_requests') return { insert: insertMock };
      return {
        select: vi.fn(() => makeQuery(++membershipSelects === 1 ? membership : (opts.otherMods ?? { count: 0, error: null }))),
      };
    }),
  });
  return { insertMock, rpcMock };
}

describe('SPH-07 leaveCommunityAction & decideLeaveRequestAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUserMock.mockResolvedValue({ id: USER_ID });
    userHasPermissionMock.mockResolvedValue(true);
  });

  it('rejects missing, blank, or oversized leave reasons and unauthorized callers', async () => {
    getUserMock.mockResolvedValue(null);
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID, reason: 'Moving away' }))).toEqual({
      ok: false, title: 'Sign in required',
    });

    getUserMock.mockResolvedValue({ id: USER_ID });
    for (const bad of ['', '   ', 'ab', 'x'.repeat(501)]) {
      expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID, reason: bad }))).toEqual({
        ok: false, title: 'Could not submit leave request', description: 'Provide a reason between 3 and 500 characters.',
      });
    }
    expect(createClientMock).not.toHaveBeenCalled();

    userHasPermissionMock.mockResolvedValue(false);
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID, reason: 'Schedule conflict' }))).toEqual({
      ok: false, title: 'Could not submit leave request', description: 'You do not have permission to request leaving.',
    });
  });

  it('blocks non-active members, creators, and sole moderators from submitting leave requests', async () => {
    mockLeaveClient({ membership: { data: { id: 'm-1', role: 'member', status: 'inactive' }, error: null } });
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID, reason: 'No longer active' }))).toEqual({
      ok: false, title: 'Could not submit leave request', description: 'You are not an active member of this community.',
    });

    mockLeaveClient({ community: { data: { id: COMMUNITY_ID, name: 'Robotics', created_by: USER_ID }, error: null } });
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID, reason: 'Graduating' }))).toEqual({
      ok: false, title: 'Could not submit leave request', description: 'You created this community. Transfer ownership before leaving.',
    });

    mockLeaveClient({ membership: { data: { id: 'm-1', role: 'moderator', status: 'active' }, error: null }, otherMods: { count: 0, error: null } });
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID, reason: 'Busy semester' }))).toEqual({
      ok: false, title: 'Could not submit leave request', description: 'You are the only moderator. Assign or transfer moderator duties before leaving.',
    });
  });

  it('creates a pending leave request without deactivating membership and notifies requester', async () => {
    const { insertMock, rpcMock } = mockLeaveClient();
    const res = await leaveCommunityAction(fd({ communityId: COMMUNITY_ID, reason: 'Graduating this term' }));
    expect(insertMock).toHaveBeenCalledWith({
      community_id: COMMUNITY_ID,
      membership_id: 'm-1',
      user_id: USER_ID,
      reason: 'Graduating this term',
    });
    expect(rpcMock).toHaveBeenCalledWith('create_notification', expect.objectContaining({
      p_user_id: USER_ID,
      p_title: 'Leave request submitted',
    }));
    expect(res).toMatchObject({ ok: true, title: 'Leave request submitted', tone: 'warning' });
    expect(revalidatePathMock).toHaveBeenCalledWith(`/sphere/communities/${COMMUNITY_ID}`);

    mockLeaveClient({ inserted: { error: { code: '23505' } } });
    expect(await leaveCommunityAction(fd({ communityId: COMMUNITY_ID, reason: 'Duplicate' }))).toEqual({
      ok: false, title: 'Could not submit leave request', description: 'You already have a pending leave request for this community.',
    });
  });

  it('decides leave requests via RPC, handles concurrent/auth errors, and survives notification failure', async () => {
    expect(await decideLeaveRequestAction(fd({ requestId: 'bad', decision: 'approve' }))).toEqual({
      ok: false, title: 'Could not update leave request', description: 'Invalid leave request identifier.',
    });

    const rpcMock = vi.fn()
      .mockResolvedValueOnce({ data: null, error: { code: 'P0001', message: 'Leave request has already been decided' } })
      .mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'You are not allowed to review this leave request' } })
      .mockResolvedValueOnce({ data: [{ request_id: REQUEST_ID, community_id: COMMUNITY_ID, requester_id: OTHER_USER_ID, decision: 'approved' }], error: null })
      .mockResolvedValueOnce({ data: null, error: { code: '500', message: 'notify failed' } });
    createClientMock.mockResolvedValue({ rpc: rpcMock });

    expect(await decideLeaveRequestAction(fd({ requestId: REQUEST_ID, decision: 'approve' }))).toEqual({
      ok: false, title: 'Could not update leave request', description: 'Leave request has already been decided',
    });
    expect(await decideLeaveRequestAction(fd({ requestId: REQUEST_ID, decision: 'reject' }))).toEqual({
      ok: false, title: 'Could not update leave request', description: 'You are not allowed to review this leave request',
    });

    const okRes = await decideLeaveRequestAction(fd({ requestId: REQUEST_ID, decision: 'approve', decisionNote: 'Approved' }));
    expect(okRes).toEqual({ ok: true, title: 'Leave request approved', tone: 'success' });
    expect(rpcMock).toHaveBeenNthCalledWith(3, 'sphere_decide_leave_request', { p_request_id: REQUEST_ID, p_decision: 'approve', p_decision_note: 'Approved' });
    expect(rpcMock).toHaveBeenNthCalledWith(4, 'create_notification', expect.objectContaining({ p_user_id: OTHER_USER_ID, p_title: 'Leave request approved' }));
  });
});
