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

import { assignMemberAction, removeMemberAction } from './actions';

describe('org membership server actions', () => {
  const auditInsert = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    auditInsert.mockResolvedValue({ error: null });
    mocks.getUser.mockResolvedValue({ id: TEST_IDS.admin });
    mocks.userHasPermission.mockResolvedValue(true);
  });

  it('assigns a member and surfaces duplicate membership errors (23505)', async () => {
    const insertMembership = vi
      .fn()
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { code: '23505', message: 'duplicate key value' } });
    mocks.createClient.mockResolvedValue({
      from: (table: string) =>
        table === 'org_memberships' ? { insert: insertMembership } : { insert: auditInsert },
    });

    await expect(
      assignMemberAction(makeForm({ orgId: TEST_IDS.org, userId: TEST_IDS.user })),
    ).resolves.toBeUndefined();
    expect(insertMembership).toHaveBeenCalledWith({ org_unit_id: TEST_IDS.org, user_id: TEST_IDS.user });
    expect(auditInsert).toHaveBeenCalledWith({
      actor_id: TEST_IDS.admin,
      target_id: TEST_IDS.user,
      action: 'org.member.assign',
      meta: { orgUnitId: TEST_IDS.org },
    });
    expect(mocks.cookieSet).toHaveBeenCalledWith(
      'nexus_orgs_flash',
      expect.stringMatching(/^member_assigned:\d+$/),
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 5 }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/orgs');
    expect(mocks.redirect).not.toHaveBeenCalled();
    await expectRedirect(
      assignMemberAction(makeForm({ orgId: TEST_IDS.org, userId: TEST_IDS.user })),
      '/admin/orgs?error=duplicate_member',
    );
  });

  it('maps foreign key errors (23503) to user_not_found or org_not_found', async () => {
    const insertMembership = vi.fn().mockResolvedValue({ error: { code: '23503' } });
    const maybeSingleOrg = vi
      .fn()
      .mockResolvedValueOnce({ data: { id: TEST_IDS.org }, error: null })
      .mockResolvedValueOnce({ data: null, error: null });
    mocks.createClient.mockResolvedValue({
      from: (table: string) =>
        table === 'org_memberships'
          ? { insert: insertMembership }
          : { select: () => ({ eq: () => ({ maybeSingle: maybeSingleOrg }) }) },
    });

    await expectRedirect(
      assignMemberAction(makeForm({ orgId: TEST_IDS.org, userId: TEST_IDS.user })),
      '/admin/orgs?error=user_not_found',
    );
    await expectRedirect(
      assignMemberAction(makeForm({ orgId: TEST_IDS.org, userId: TEST_IDS.user })),
      '/admin/orgs?error=org_not_found',
    );
  });

  it('removes an existing membership scoped to its unit and reports missing rows', async () => {
    const maybeSingleDelete = vi
      .fn()
      .mockResolvedValueOnce({ data: { id: TEST_IDS.membership, user_id: TEST_IDS.user }, error: null })
      .mockResolvedValueOnce({ data: null, error: null });
    const eqOrg = vi.fn(() => ({ select: () => ({ maybeSingle: maybeSingleDelete }) }));
    const eqId = vi.fn(() => ({ eq: eqOrg }));
    mocks.createClient.mockResolvedValue({
      from: (table: string) =>
        table === 'org_memberships' ? { delete: () => ({ eq: eqId }) } : { insert: auditInsert },
    });

    await expect(
      removeMemberAction(makeForm({ membershipId: TEST_IDS.membership, orgId: TEST_IDS.org })),
    ).resolves.toBeUndefined();
    expect(eqId).toHaveBeenCalledWith('id', TEST_IDS.membership);
    expect(eqOrg).toHaveBeenCalledWith('org_unit_id', TEST_IDS.org);
    expect(auditInsert).toHaveBeenCalledWith({
      actor_id: TEST_IDS.admin,
      target_id: TEST_IDS.user,
      action: 'org.member.remove',
      meta: { orgUnitId: TEST_IDS.org, membershipId: TEST_IDS.membership },
    });
    expect(mocks.cookieSet).toHaveBeenCalledWith(
      'nexus_orgs_flash',
      expect.stringMatching(/^member_removed:\d+$/),
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 5 }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/orgs');
    expect(mocks.redirect).not.toHaveBeenCalled();
    await expectRedirect(
      removeMemberAction(makeForm({ membershipId: TEST_IDS.membership, orgId: TEST_IDS.org })),
      '/admin/orgs?error=membership_not_found',
    );
  });
});
