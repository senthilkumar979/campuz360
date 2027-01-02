import { beforeEach, describe, expect, it, vi } from 'vitest';
import { expectRedirect, RedirectSignal } from '../orgs/actions-test-utils';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  createClient: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new RedirectSignal(url);
  }),
}));

vi.mock('@campuz360/auth/server', () => ({
  getUser: mocks.getUser,
  createClient: mocks.createClient,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

import { grantAdminCapabilityAction, revokeAdminCapabilityAction } from './actions';

const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const TEACHER_ID = '22222222-2222-4222-8222-222222222222';
const GRANT_ID = '33333333-3333-4333-8333-333333333333';

function makeForm(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

function makeClient(hasCap: boolean, rpcResult: { data: unknown; error: { code?: string; message?: string } | null } = { data: GRANT_ID, error: null }) {
  const rpc = vi.fn(async (fn: string) => {
    if (fn === 'has_admin_capability') return { data: hasCap, error: null };
    if (fn === 'get_user_admin_capabilities') return { data: hasCap ? ['manage_admins'] : [], error: null };
    return rpcResult;
  });
  const from = vi.fn((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({ maybeSingle: () => Promise.resolve({ data: { is_active: true }, error: null }) }),
        }),
      };
    }
    throw new Error(`Unexpected table: ${table}`);
  });
  return { rpc, from, auth: { mfa: { getAuthenticatorAssuranceLevel: vi.fn().mockResolvedValue({ data: { currentLevel: 'aal1', nextLevel: 'aal1' } }) } } };
}

describe('Administrators Server Actions (AUT-05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ id: ADMIN_ID });
  });

  it('redirects unauthenticated and unauthorized users', async () => {
    mocks.getUser.mockResolvedValueOnce(null);
    await expectRedirect(
      grantAdminCapabilityAction(makeForm({ granteeId: TEACHER_ID, capability: 'manage_users', reason: 'Valid reason', confirmed: 'true' })),
      '/login',
    );

    mocks.createClient.mockResolvedValue(makeClient(false));
    await expectRedirect(
      grantAdminCapabilityAction(makeForm({ granteeId: TEACHER_ID, capability: 'manage_users', reason: 'Valid reason', confirmed: 'true' })),
      '/admin/administrators?error=forbidden',
    );
  });

  it('blocks self-grant and missing confirmation before calling RPC', async () => {
    const client = makeClient(true);
    mocks.createClient.mockResolvedValue(client);

    await expectRedirect(
      grantAdminCapabilityAction(makeForm({ granteeId: ADMIN_ID, capability: 'manage_admins', reason: 'Self grant', confirmed: 'true' })),
      '/admin/administrators?error=self_grant_blocked',
    );
    await expectRedirect(
      grantAdminCapabilityAction(makeForm({ granteeId: TEACHER_ID, capability: 'manage_users', reason: 'Valid reason' })),
      '/admin/administrators?error=confirmation_required',
    );
    expect(client.rpc).not.toHaveBeenCalledWith('grant_admin_capability', expect.anything());
  });

  it('grants and revokes with revalidation and enforces last-admin error feedback', async () => {
    const client = makeClient(true);
    mocks.createClient.mockResolvedValue(client);

    await expectRedirect(
      grantAdminCapabilityAction(
        makeForm({
          granteeId: TEACHER_ID,
          capability: 'manage_users',
          validFrom: '2027-01-10T09:30',
          reason: 'Approved onboarding',
          confirmed: 'true',
        }),
      ),
      '/admin/administrators?success=grant_created',
    );
    expect(client.rpc).toHaveBeenCalledWith(
      'grant_admin_capability',
      expect.objectContaining({ p_valid_from: '2027-01-10T09:30:00+05:30' }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/nexus/admin/administrators');

    await expectRedirect(
      grantAdminCapabilityAction(
        makeForm({
          granteeId: TEACHER_ID,
          capability: 'manage_users',
          validFrom: 'not-a-date',
          reason: 'Approved onboarding',
          confirmed: 'true',
        }),
      ),
      '/admin/administrators?error=invalid_input',
    );

    mocks.createClient.mockResolvedValue(
      makeClient(true, { data: null, error: { code: 'P0001', message: 'Cannot revoke the final active administrator' } }),
    );
    await expectRedirect(
      revokeAdminCapabilityAction(makeForm({ grantId: GRANT_ID, reason: 'Offboarding', confirmed: 'true' })),
      '/admin/administrators?error=last_admin_protected',
    );
  });
});
