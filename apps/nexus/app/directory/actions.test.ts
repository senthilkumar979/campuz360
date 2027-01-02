import { beforeEach, describe, expect, it, vi } from 'vitest';

const { revalidatePathMock, requireAdminCapabilityMock, getUserMock, createClientMock } = vi.hoisted(() => ({
  revalidatePathMock: vi.fn(),
  requireAdminCapabilityMock: vi.fn(),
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

vi.mock('@/lib/admin-grants-server', () => ({
  requireAdminCapability: requireAdminCapabilityMock,
}));

import { revokeRoleAction, unsuspendUserAction } from './actions';

const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const TARGET_ID = '22222222-2222-4222-8222-222222222222';
const USER_ROLE_ID = '33333333-3333-4333-8333-333333333333';

function makeFormData(userId?: string): FormData {
  const fd = new FormData();
  if (userId !== undefined) fd.set('userId', userId);
  return fd;
}

function makeSupabaseMock({
  updatedRow = { id: TARGET_ID } as { id: string } | null,
  updateError = null as { message: string } | null,
  auditError = null as { message: string } | null,
} = {}) {
  const maybeSingle = vi.fn().mockResolvedValue({ data: updatedRow, error: updateError });
  const select = vi.fn().mockReturnValue({ maybeSingle });
  const eqIsActive = vi.fn().mockReturnValue({ select });
  const eqId = vi.fn().mockReturnValue({ eq: eqIsActive });
  const update = vi.fn().mockReturnValue({ eq: eqId });
  const insert = vi.fn().mockResolvedValue({ error: auditError });

  const from = vi.fn((table: string) => {
    if (table === 'profiles') return { update };
    if (table === 'audit_events') return { insert };
    throw new Error(`Unexpected table access: ${table}`);
  });

  return {
    client: { from },
    spies: { from, update, eqId, eqIsActive, select, maybeSingle, insert },
  };
}

describe('unsuspendUserAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('unsuspends a suspended user when called by an active manage_users admin', async () => {
    const { client, spies } = makeSupabaseMock({ updatedRow: { id: TARGET_ID } });
    requireAdminCapabilityMock.mockResolvedValue({
      ok: true,
      user: { id: ADMIN_ID },
      supabase: client,
      capabilities: ['manage_users'],
    });

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(requireAdminCapabilityMock).toHaveBeenCalledWith('manage_users');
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

  it('blocks callers without manage_users (including legacy nexus.admin)', async () => {
    requireAdminCapabilityMock.mockResolvedValue({
      ok: false,
      status: 403,
      error: 'Insufficient administrator capability.',
    });

    const result = await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(result).toMatchObject({ ok: false });
    expect(requireAdminCapabilityMock).toHaveBeenCalledWith('manage_users');
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('blocks suspended admin callers when requireAdminCapability returns 401', async () => {
    requireAdminCapabilityMock.mockResolvedValue({
      ok: false,
      status: 401,
      error: 'Authentication required for an active account.',
    });

    const result = await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(result).toMatchObject({ ok: false, title: 'Sign in required' });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('prevents self-unsuspend even when manage_users is active', async () => {
    const { client, spies } = makeSupabaseMock();
    requireAdminCapabilityMock.mockResolvedValue({
      ok: true,
      user: { id: TARGET_ID },
      supabase: client,
      capabilities: ['manage_users'],
    });

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(spies.update).not.toHaveBeenCalled();
    expect(spies.insert).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('returns early for unauthenticated callers', async () => {
    requireAdminCapabilityMock.mockResolvedValue({
      ok: false,
      status: 401,
      error: 'Authentication required for an active account.',
    });

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('returns early for missing or invalid UUID userId', async () => {
    await unsuspendUserAction(makeFormData());
    await unsuspendUserAction(makeFormData('not-a-uuid'));

    expect(requireAdminCapabilityMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('does not log duplicate audit events or revalidate when target is already active', async () => {
    const { client, spies } = makeSupabaseMock({ updatedRow: null });
    requireAdminCapabilityMock.mockResolvedValue({
      ok: true,
      user: { id: ADMIN_ID },
      supabase: client,
      capabilities: ['manage_users'],
    });

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(spies.update).toHaveBeenCalled();
    expect(spies.insert).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('does not log audit event or revalidate when profile update fails', async () => {
    const { client, spies } = makeSupabaseMock({
      updatedRow: null,
      updateError: { message: 'insufficient privilege' },
    });
    requireAdminCapabilityMock.mockResolvedValue({
      ok: true,
      user: { id: ADMIN_ID },
      supabase: client,
      capabilities: ['manage_users'],
    });

    await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(spies.update).toHaveBeenCalled();
    expect(spies.insert).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('returns a warning instead of silent success when audit insert fails', async () => {
    const { client } = makeSupabaseMock({ auditError: { message: 'audit down' } });
    requireAdminCapabilityMock.mockResolvedValue({
      ok: true,
      user: { id: ADMIN_ID },
      supabase: client,
      capabilities: ['manage_users'],
    });

    const result = await unsuspendUserAction(makeFormData(TARGET_ID));

    expect(result).toMatchObject({
      ok: true,
      tone: 'warning',
      description: 'The account is active again, but the audit entry could not be recorded.',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/directory');
  });
});

function makeRoleFormData(userRoleId?: string): FormData {
  const fd = new FormData();
  if (userRoleId !== undefined) fd.set('userRoleId', userRoleId);
  return fd;
}

function makeRevokeSupabaseMock({
  hasPermission = true,
  rpcData = {
    userRoleId: USER_ROLE_ID,
    userId: TARGET_ID,
    roleId: '44444444-4444-4444-8444-444444444444',
    roleKey: 'module_admin',
    roleName: 'Module Admin',
    moduleScope: 'flow',
    orgUnitId: null,
  } as Record<string, unknown> | null,
  rpcError = null as { code?: string; message?: string } | null,
} = {}) {
  const rpc = vi.fn((fn: string) => {
    if (fn === 'has_permission') return Promise.resolve({ data: hasPermission, error: null });
    if (fn === 'nexus_revoke_role') return Promise.resolve({ data: rpcData, error: rpcError });
    throw new Error(`Unexpected rpc call: ${fn}`);
  });

  const from = vi.fn((table: string) => {
    throw new Error(`Unexpected direct table access: ${table}`);
  });

  return { client: { rpc, from }, spies: { rpc, from } };
}

describe('revokeRoleAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects missing or invalid role-assignment IDs before calling auth or Supabase', async () => {
    const missingResult = await revokeRoleAction(makeRoleFormData());
    const invalidResult = await revokeRoleAction(makeRoleFormData('not-a-uuid'));

    expect(missingResult).toEqual({
      ok: false,
      title: 'Could not revoke role',
      description: 'Choose a valid role assignment.',
    });
    expect(invalidResult).toEqual({
      ok: false,
      title: 'Could not revoke role',
      description: 'Choose a valid role assignment.',
    });
    expect(getUserMock).not.toHaveBeenCalled();
    expect(createClientMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('rejects signed-out callers before creating a Supabase client', async () => {
    getUserMock.mockResolvedValue(null);

    const result = await revokeRoleAction(makeRoleFormData(USER_ROLE_ID));

    expect(result).toEqual({ ok: false, title: 'Sign in required' });
    expect(createClientMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('blocks suspended and non-admin callers when has_permission returns false', async () => {
    const { client, spies } = makeRevokeSupabaseMock({ hasPermission: false });
    getUserMock.mockResolvedValue({ id: ADMIN_ID });
    createClientMock.mockResolvedValue(client);

    const result = await revokeRoleAction(makeRoleFormData(USER_ROLE_ID));

    expect(result).toEqual({
      ok: false,
      title: 'Not allowed',
      description: 'Only active Nexus admins can revoke roles.',
    });
    expect(spies.rpc).toHaveBeenCalledTimes(1);
    expect(spies.rpc).toHaveBeenCalledWith('has_permission', {
      p_user_id: ADMIN_ID,
      p_permission: 'nexus.admin',
    });
    expect(spies.rpc).not.toHaveBeenCalledWith('nexus_revoke_role', expect.anything());
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('blocks revoking the last active Platform Admin with a friendly message', async () => {
    const { client, spies } = makeRevokeSupabaseMock({
      hasPermission: true,
      rpcData: null,
      rpcError: {
        code: 'P0001',
        message: "You can't remove the last Platform Admin.",
      },
    });
    getUserMock.mockResolvedValue({ id: ADMIN_ID });
    createClientMock.mockResolvedValue(client);

    const result = await revokeRoleAction(makeRoleFormData(USER_ROLE_ID));

    expect(result).toEqual({
      ok: false,
      title: "You can't remove the last Platform Admin.",
      description: 'At least one active Platform Admin must remain.',
    });
    expect(spies.rpc).toHaveBeenCalledWith('nexus_revoke_role', {
      p_user_role_id: USER_ROLE_ID,
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('allows self-revoke when another active Platform Admin exists', async () => {
    const { client, spies } = makeRevokeSupabaseMock({
      hasPermission: true,
      rpcData: {
        userRoleId: USER_ROLE_ID,
        userId: ADMIN_ID,
        roleId: '44444444-4444-4444-8444-444444444444',
        roleKey: 'platform_admin',
        roleName: 'Platform Admin',
        moduleScope: null,
        orgUnitId: null,
      },
    });
    getUserMock.mockResolvedValue({ id: ADMIN_ID });
    createClientMock.mockResolvedValue(client);

    const result = await revokeRoleAction(makeRoleFormData(USER_ROLE_ID));

    expect(result).toEqual({
      ok: true,
      title: 'Role revoked',
      description: 'Platform Admin was removed from this account.',
    });
    expect(spies.rpc).toHaveBeenCalledWith('nexus_revoke_role', {
      p_user_role_id: USER_ROLE_ID,
    });
    expect(spies.from).not.toHaveBeenCalled();
    expect(revalidatePathMock).toHaveBeenCalledWith('/directory');
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/audit');
  });

  it('calls nexus_revoke_role with only the assignment ID and revalidates /directory and /admin/audit', async () => {
    const { client, spies } = makeRevokeSupabaseMock({ hasPermission: true });
    getUserMock.mockResolvedValue({ id: ADMIN_ID });
    createClientMock.mockResolvedValue(client);

    const formData = makeRoleFormData(USER_ROLE_ID);
    formData.set('userId', TARGET_ID);
    formData.set('roleId', '99999999-9999-4999-8999-999999999999');

    const result = await revokeRoleAction(formData);

    expect(result).toEqual({
      ok: true,
      title: 'Role revoked',
      description: 'Module Admin was removed from this account.',
    });
    expect(spies.rpc).toHaveBeenCalledWith('nexus_revoke_role', {
      p_user_role_id: USER_ROLE_ID,
    });
    expect(spies.from).not.toHaveBeenCalled();
    expect(revalidatePathMock).toHaveBeenCalledTimes(2);
    expect(revalidatePathMock).toHaveBeenCalledWith('/directory');
    expect(revalidatePathMock).toHaveBeenCalledWith('/admin/audit');
  });

  it('returns a safe failure toast without revalidating when the RPC fails', async () => {
    const { client } = makeRevokeSupabaseMock({
      hasPermission: true,
      rpcData: null,
      rpcError: { code: 'XX000', message: 'internal database stack trace' },
    });
    getUserMock.mockResolvedValue({ id: ADMIN_ID });
    createClientMock.mockResolvedValue(client);

    const result = await revokeRoleAction(makeRoleFormData(USER_ROLE_ID));

    expect(result).toEqual({
      ok: false,
      title: 'Could not revoke role',
      description: 'Please try again in a moment.',
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});
