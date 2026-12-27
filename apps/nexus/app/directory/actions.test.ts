import { beforeEach, describe, expect, it, vi } from 'vitest';

const { revalidatePathMock, getUserMock, createClientMock } = vi.hoisted(() => ({
  revalidatePathMock: vi.fn(),
  getUserMock: vi.fn(),
  createClientMock: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock('@campuz360/auth/server', () => ({
  getUser: getUserMock,
  createClient: createClientMock,
}));

import { unsuspendUserAction } from './actions';

const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const TARGET_ID = '22222222-2222-4222-8222-222222222222';

function makeFormData(userId?: string): FormData {
  const fd = new FormData();
  if (userId !== undefined) fd.set('userId', userId);
  return fd;
}

function makeSupabaseMock({
  hasPermission = true,
  updatedRow = { id: TARGET_ID } as { id: string } | null,
  updateError = null as { message: string } | null,
} = {}) {
  const rpc = vi.fn().mockResolvedValue({ data: hasPermission, error: null });
  const maybeSingle = vi.fn().mockResolvedValue({ data: updatedRow, error: updateError });
  const select = vi.fn().mockReturnValue({ maybeSingle });
  const eqIsActive = vi.fn().mockReturnValue({ select });
  const eqId = vi.fn().mockReturnValue({ eq: eqIsActive });
  const update = vi.fn().mockReturnValue({ eq: eqId });
  const insert = vi.fn().mockResolvedValue({ error: null });

  const from = vi.fn((table: string) => {
    if (table === 'profiles') return { update };
    if (table === 'audit_events') return { insert };
    throw new Error(`Unexpected table access: ${table}`);
  });

  return {
    client: { rpc, from },
    spies: { rpc, from, update, eqId, eqIsActive, select, maybeSingle, insert },
  };
}

describe('unsuspendUserAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('unsuspends a suspended user when called by an active nexus.admin', async () => {
    const { client, spies } = makeSupabaseMock({ hasPermission: true, updatedRow: { id: TARGET_ID } });
    getUserMock.mockResolvedValue({ id: ADMIN_ID });
    createClientMock.mockResolvedValue(client);

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(spies.rpc).toHaveBeenCalledWith('has_permission', {
      p_user_id: ADMIN_ID,
      p_permission: 'nexus.admin',
    });
    expect(spies.from).toHaveBeenCalledWith('profiles');
    expect(spies.from).not.toHaveBeenCalledWith('user_roles');
    expect(spies.update).toHaveBeenCalledWith({
      is_active: true,
      updated_at: expect.any(String),
    });
    expect(spies.eqId).toHaveBeenCalledWith('id', TARGET_ID);
    expect(spies.eqIsActive).toHaveBeenCalledWith('is_active', false);
    expect(spies.insert).toHaveBeenCalledWith({
      actor_id: ADMIN_ID,
      target_id: TARGET_ID,
      action: 'user.unsuspend',
      meta: {},
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/directory');
    expect(revalidatePathMock).toHaveBeenCalledWith('/');
  });

  it('blocks non-admin callers without updating profiles or recording an audit event', async () => {
    const { client, spies } = makeSupabaseMock({ hasPermission: false });
    getUserMock.mockResolvedValue({ id: ADMIN_ID });
    createClientMock.mockResolvedValue(client);

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(spies.rpc).toHaveBeenCalledWith('has_permission', {
      p_user_id: ADMIN_ID,
      p_permission: 'nexus.admin',
    });
    expect(spies.update).not.toHaveBeenCalled();
    expect(spies.insert).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('blocks suspended admin callers when has_permission returns false', async () => {
    const { client, spies } = makeSupabaseMock({ hasPermission: false });
    getUserMock.mockResolvedValue({ id: ADMIN_ID });
    createClientMock.mockResolvedValue(client);

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(spies.update).not.toHaveBeenCalled();
    expect(spies.insert).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('prevents self-unsuspend even when has_permission would return true', async () => {
    const { client, spies } = makeSupabaseMock({ hasPermission: true });
    getUserMock.mockResolvedValue({ id: TARGET_ID });
    createClientMock.mockResolvedValue(client);

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(spies.rpc).not.toHaveBeenCalled();
    expect(spies.update).not.toHaveBeenCalled();
    expect(spies.insert).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('returns early for unauthenticated callers', async () => {
    const { client, spies } = makeSupabaseMock();
    getUserMock.mockResolvedValue(null);
    createClientMock.mockResolvedValue(client);

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(createClientMock).not.toHaveBeenCalled();
    expect(spies.update).not.toHaveBeenCalled();
    expect(spies.insert).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('returns early for missing or invalid UUID userId', async () => {
    getUserMock.mockResolvedValue({ id: ADMIN_ID });

    await unsuspendUserAction(makeFormData());
    await unsuspendUserAction(makeFormData('not-a-uuid'));

    expect(getUserMock).not.toHaveBeenCalled();
    expect(createClientMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('does not log duplicate audit events or revalidate when target is already active', async () => {
    const { client, spies } = makeSupabaseMock({ hasPermission: true, updatedRow: null });
    getUserMock.mockResolvedValue({ id: ADMIN_ID });
    createClientMock.mockResolvedValue(client);

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(spies.update).toHaveBeenCalled();
    expect(spies.insert).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('does not log audit event or revalidate when profile update fails', async () => {
    const { client, spies } = makeSupabaseMock({
      hasPermission: true,
      updatedRow: null,
      updateError: { message: 'insufficient privilege' },
    });
    getUserMock.mockResolvedValue({ id: ADMIN_ID });
    createClientMock.mockResolvedValue(client);

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(spies.update).toHaveBeenCalled();
    expect(spies.insert).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});
