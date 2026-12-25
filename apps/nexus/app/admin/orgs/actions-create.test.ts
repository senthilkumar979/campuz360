import { beforeEach, describe, expect, it, vi } from 'vitest';
import { expectRedirect, makeForm, RedirectSignal, TEST_IDS } from './actions-test-utils';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  userHasPermission: vi.fn(),
  createClient: vi.fn(),
  cookieSet: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new RedirectSignal(url);
  }),
}));

vi.mock('@campuz360/auth/server', () => ({
  getUser: mocks.getUser,
  userHasPermission: mocks.userHasPermission,
  createClient: mocks.createClient,
}));
vi.mock('next/headers', () => ({ cookies: vi.fn(async () => ({ set: mocks.cookieSet })) }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

import { assignMemberAction, createOrgAction, removeMemberAction } from './actions';

describe('org admin auth guards and createOrgAction', () => {
  const auditInsert = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    auditInsert.mockResolvedValue({ error: null });
    mocks.getUser.mockResolvedValue({ id: TEST_IDS.admin });
    mocks.userHasPermission.mockResolvedValue(true);
  });

  it('redirects unauthenticated users to /login without touching the database', async () => {
    mocks.getUser.mockResolvedValue(null);
    await expectRedirect(createOrgAction(makeForm({ name: 'Physics' })), '/login');
    await expectRedirect(assignMemberAction(makeForm({ orgId: TEST_IDS.org, userId: TEST_IDS.user })), '/login');
    await expectRedirect(
      removeMemberAction(makeForm({ membershipId: TEST_IDS.membership, orgId: TEST_IDS.org })),
      '/login',
    );
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('redirects non-admin users to / without touching the database', async () => {
    mocks.userHasPermission.mockResolvedValue(false);
    await expectRedirect(createOrgAction(makeForm({ name: 'Physics' })), '/');
    await expectRedirect(assignMemberAction(makeForm({ orgId: TEST_IDS.org, userId: TEST_IDS.user })), '/');
    await expectRedirect(
      removeMemberAction(makeForm({ membershipId: TEST_IDS.membership, orgId: TEST_IDS.org })),
      '/',
    );
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('creates a root unit and ignores any client-supplied actorId', async () => {
    const insertOrg = vi.fn(() => ({
      select: () => ({ single: vi.fn().mockResolvedValue({ data: { id: TEST_IDS.org }, error: null }) }),
    }));
    mocks.createClient.mockResolvedValue({
      from: (table: string) =>
        table === 'org_units' ? { insert: insertOrg } : { insert: auditInsert },
    });

    await expect(
      createOrgAction(makeForm({ name: '  Engineering  ', parentId: '', actorId: TEST_IDS.spoofedActor })),
    ).resolves.toBeUndefined();
    expect(insertOrg).toHaveBeenCalledWith({ name: 'Engineering', parent_id: null });
    expect(auditInsert).toHaveBeenCalledWith({
      actor_id: TEST_IDS.admin,
      target_id: null,
      action: 'org.create',
      meta: { orgUnitId: TEST_IDS.org, name: 'Engineering', parentId: null },
    });
    expect(mocks.cookieSet).toHaveBeenCalledWith(
      'nexus_orgs_flash',
      expect.stringMatching(/^org_created:\d+$/),
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 5 }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/orgs');
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it('creates a child unit when parent exists and rejects missing parents', async () => {
    const insertOrg = vi.fn(() => ({
      select: () => ({ single: vi.fn().mockResolvedValue({ data: { id: TEST_IDS.org }, error: null }) }),
    }));
    const maybeSingleParent = vi
      .fn()
      .mockResolvedValueOnce({ data: { id: TEST_IDS.parent }, error: null })
      .mockResolvedValueOnce({ data: null, error: null });
    mocks.createClient.mockResolvedValue({
      from: (table: string) =>
        table === 'org_units'
          ? { select: () => ({ eq: () => ({ maybeSingle: maybeSingleParent }) }), insert: insertOrg }
          : { insert: auditInsert },
    });

    await expect(
      createOrgAction(makeForm({ name: 'Computer Science', parentId: TEST_IDS.parent })),
    ).resolves.toBeUndefined();
    expect(insertOrg).toHaveBeenCalledWith({ name: 'Computer Science', parent_id: TEST_IDS.parent });
    expect(mocks.cookieSet).toHaveBeenCalledWith(
      'nexus_orgs_flash',
      expect.stringMatching(/^org_created:\d+$/),
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 5 }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/orgs');
    expect(mocks.redirect).not.toHaveBeenCalled();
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
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('maps Postgres permission denied (42501) to permission_denied', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const insertOrg = vi.fn(() => ({
      select: () => ({
        single: vi.fn().mockResolvedValue({ data: null, error: { code: '42501', message: 'permission denied' } }),
      }),
    }));
    mocks.createClient.mockResolvedValue({ from: () => ({ insert: insertOrg }) });

    await expectRedirect(
      createOrgAction(makeForm({ name: 'Engineering', parentId: '' })),
      '/admin/orgs?error=permission_denied',
    );
    errSpy.mockRestore();
  });
});
