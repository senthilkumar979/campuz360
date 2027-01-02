import { beforeEach, describe, expect, it, vi } from 'vitest';
import { expectRedirect, makeForm, RedirectSignal, TEST_IDS } from './actions-test-utils';

const mocks = vi.hoisted(() => ({
  requireAdminCapability: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new RedirectSignal(url);
  }),
}));

vi.mock('@/lib/admin-grants-server', () => ({
  requireAdminCapability: mocks.requireAdminCapability,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

import { assignMemberAction, createOrgAction, removeMemberAction } from './actions';

describe('org admin auth guards and createOrgAction', () => {
  const auditInsert = vi.fn();
  const mockDb = (from: (table: string) => unknown) => {
    mocks.requireAdminCapability.mockResolvedValue({
      ok: true,
      user: { id: TEST_IDS.admin },
      supabase: { from },
      capabilities: ['manage_organisation'],
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    auditInsert.mockResolvedValue({ error: null });
    mockDb(() => {
      throw new Error('Unexpected DB call');
    });
  });

  it('redirects unauthenticated users to /login without touching the database', async () => {
    mocks.requireAdminCapability.mockResolvedValue({ ok: false, status: 401, error: 'Auth required' });
    await expectRedirect(createOrgAction(makeForm({ name: 'Physics' })), '/login');
    await expectRedirect(assignMemberAction(makeForm({ orgId: TEST_IDS.org, userId: TEST_IDS.user })), '/login');
    await expectRedirect(
      removeMemberAction(makeForm({ membershipId: TEST_IDS.membership, orgId: TEST_IDS.org })),
      '/login',
    );
  });

  it('redirects callers without manage_organisation to / without touching the database', async () => {
    mocks.requireAdminCapability.mockResolvedValue({ ok: false, status: 403, error: 'Forbidden' });
    await expectRedirect(createOrgAction(makeForm({ name: 'Physics' })), '/');
    await expectRedirect(assignMemberAction(makeForm({ orgId: TEST_IDS.org, userId: TEST_IDS.user })), '/');
    await expectRedirect(
      removeMemberAction(makeForm({ membershipId: TEST_IDS.membership, orgId: TEST_IDS.org })),
      '/',
    );
    expect(mocks.requireAdminCapability).toHaveBeenCalledWith('manage_organisation');
  });

  it('creates a root unit and ignores any client-supplied actorId', async () => {
    const insertOrg = vi.fn(() => ({
      select: () => ({ single: vi.fn().mockResolvedValue({ data: { id: TEST_IDS.org }, error: null }) }),
    }));
    mockDb((table: string) => (table === 'org_units' ? { insert: insertOrg } : { insert: auditInsert }));

    await expectRedirect(
      createOrgAction(makeForm({ name: '  Engineering  ', parentId: '', actorId: TEST_IDS.spoofedActor })),
      '/admin/orgs?success=org_created',
    );
    expect(insertOrg).toHaveBeenCalledWith({ name: 'Engineering', parent_id: null });
    expect(auditInsert).toHaveBeenCalledWith({
      actor_id: TEST_IDS.admin,
      target_id: null,
      action: 'org.create',
      meta: { orgUnitId: TEST_IDS.org, name: 'Engineering', parentId: null },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/nexus/admin/orgs');
  });

  it('creates a child unit when parent exists and rejects missing parents', async () => {
    const insertOrg = vi.fn(() => ({
      select: () => ({ single: vi.fn().mockResolvedValue({ data: { id: TEST_IDS.org }, error: null }) }),
    }));
    const maybeSingleParent = vi
      .fn()
      .mockResolvedValueOnce({ data: { id: TEST_IDS.parent }, error: null })
      .mockResolvedValueOnce({ data: null, error: null });
    mockDb((table: string) =>
      table === 'org_units'
        ? { select: () => ({ eq: () => ({ maybeSingle: maybeSingleParent }) }), insert: insertOrg }
        : { insert: auditInsert },
    );

    await expectRedirect(
      createOrgAction(makeForm({ name: 'Computer Science', parentId: TEST_IDS.parent })),
      '/admin/orgs?success=org_created',
    );
    expect(insertOrg).toHaveBeenCalledWith({ name: 'Computer Science', parent_id: TEST_IDS.parent });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/nexus/admin/orgs');
    await expectRedirect(
      createOrgAction(makeForm({ name: 'Orphan Dept', parentId: TEST_IDS.parent })),
      '/admin/orgs?error=parent_not_found',
    );
    expect(insertOrg).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid unit names and malformed parent UUIDs before database calls', async () => {
    await expectRedirect(createOrgAction(makeForm({ name: 'X', parentId: '' })), '/admin/orgs?error=invalid_org_name');
    await expectRedirect(
      createOrgAction(makeForm({ name: 'Valid Name', parentId: 'bad-id' })),
      '/admin/orgs?error=invalid_parent',
    );
  });

  it('maps Postgres permission denied (42501) to permission_denied', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const insertOrg = vi.fn(() => ({
      select: () => ({
        single: vi.fn().mockResolvedValue({ data: null, error: { code: '42501', message: 'permission denied' } }),
      }),
    }));
    mockDb(() => ({ insert: insertOrg }));

    await expectRedirect(
      createOrgAction(makeForm({ name: 'Engineering', parentId: '' })),
      '/admin/orgs?error=permission_denied',
    );
    errSpy.mockRestore();
  });

  it('redirects to audit_failed and revalidates when audit insert fails after org creation', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const insertOrg = vi.fn(() => ({
      select: () => ({ single: vi.fn().mockResolvedValue({ data: { id: TEST_IDS.org }, error: null }) }),
    }));
    auditInsert.mockResolvedValueOnce({ error: { code: '42501' } });
    mockDb((table: string) => (table === 'org_units' ? { insert: insertOrg } : { insert: auditInsert }));

    await expectRedirect(
      createOrgAction(makeForm({ name: 'Engineering', parentId: '' })),
      '/admin/orgs?error=audit_failed',
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/nexus/admin/orgs');
    errSpy.mockRestore();
  });
});
