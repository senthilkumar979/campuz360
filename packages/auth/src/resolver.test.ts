import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getUserMock, createClientMock } = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  createClientMock: vi.fn(),
}));

vi.mock('./server', () => ({
  getUser: getUserMock,
  createClient: createClientMock,
}));

import {
  PermissionDeniedError,
  assertPermission,
  getEffectivePermissions,
  invalidatePermissionCache,
  loadVerifiedActor,
} from './resolver';

function mockSupabase({
  isActive = true,
  roleRows = [{ org_unit_id: null, roles: { key: 'platform_admin' } }] as unknown[],
  memberships = [{ org_unit_id: 'dept-cs' }] as unknown[],
  membershipsError = null as unknown,
} = {}) {
  return {
    from: (table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: 'user-1', is_active: isActive }, error: null }),
            }),
          }),
        };
      }
      if (table === 'org_memberships') {
        return {
          select: () => ({
            eq: async () => ({ data: memberships, error: membershipsError }),
          }),
        };
      }
      return {
        select: () => ({
          eq: async () => ({ data: roleRows, error: null }),
        }),
      };
    },
  };
}

describe('server-only auth resolver', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidatePermissionCache();
  });

  it('returns null and fails closed when there is no verified session user', async () => {
    getUserMock.mockResolvedValue(null);
    const actor = await loadVerifiedActor();
    expect(actor).toBeNull();
    expect(getEffectivePermissions(actor).permissions).toEqual([]);
    expect(() =>
      assertPermission(actor, 'users.manage', { type: 'campus', id: 'default' }),
    ).toThrow(PermissionDeniedError);
  });

  it('fails closed for unbranded client-supplied actor objects', () => {
    const forgedActor = {
      id: 'user-1',
      isActive: true,
      hasCampusMembership: true,
      roleGrants: [{ roleKey: 'platform_admin', scope: { type: 'campus', id: 'default' } }],
    };
    expect(getEffectivePermissions(forgedActor as never).permissions).toEqual([]);
    expect(() =>
      assertPermission(forgedActor as never, 'users.manage', { type: 'campus', id: 'default' }),
    ).toThrow(PermissionDeniedError);
  });

  it('loads verified active actor with org_memberships and leaves delegations empty', async () => {
    getUserMock.mockResolvedValue({ id: 'admin-1' });
    createClientMock.mockResolvedValue(mockSupabase());

    const actor = await loadVerifiedActor();
    expect(actor).not.toBeNull();
    expect(actor?.delegations).toEqual([]);

    const first = getEffectivePermissions(actor, { type: 'campus', id: 'default' });
    expect(first.permissions).toContain('users.manage');

    const nextVersion = invalidatePermissionCache('admin-1');
    expect(nextVersion).toBeGreaterThan(first.version);

    // Reload actor after role revocation and confirm old permissions are no longer returned.
    createClientMock.mockResolvedValue(mockSupabase({ roleRows: [] }));
    const revokedActor = await loadVerifiedActor();
    expect(revokedActor).not.toBeNull();
    const afterRevoke = getEffectivePermissions(revokedActor, { type: 'campus', id: 'default' });
    expect(afterRevoke.version).toBe(nextVersion);
    expect(afterRevoke.permissions).not.toContain('users.manage');
    expect(afterRevoke.permissions).toEqual([]);
  });

  it('does not reuse cached permissions when actor grants or delegations snapshot changes', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    createClientMock.mockResolvedValue(
      mockSupabase({ roleRows: [{ org_unit_id: null, roles: { key: 'platform_admin' } }] }),
    );
    const adminActor = await loadVerifiedActor();
    expect(getEffectivePermissions(adminActor, { type: 'campus', id: 'default' }).permissions).toContain('users.manage');

    createClientMock.mockResolvedValue(
      mockSupabase({ roleRows: [{ org_unit_id: null, roles: { key: 'student' } }] }),
    );
    const studentActor = await loadVerifiedActor();
    expect(getEffectivePermissions(studentActor, { type: 'campus', id: 'default' }).permissions).not.toContain('users.manage');
  });

  it('returns null when user has no org_memberships or lookup fails', async () => {
    getUserMock.mockResolvedValue({ id: 'no-campus-1' });
    createClientMock.mockResolvedValue(mockSupabase({ memberships: [] }));
    expect(await loadVerifiedActor()).toBeNull();

    createClientMock.mockResolvedValue(mockSupabase({ membershipsError: { message: 'boom' } }));
    expect(await loadVerifiedActor()).toBeNull();
  });

  it('returns null when profile is suspended (is_active = false)', async () => {
    getUserMock.mockResolvedValue({ id: 'suspended-1' });
    createClientMock.mockResolvedValue(mockSupabase({ isActive: false, roleRows: [] }));
    expect(await loadVerifiedActor()).toBeNull();
  });
});
