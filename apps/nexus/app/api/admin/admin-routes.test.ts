import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock('@campuz360/auth/server', () => ({
  getUser: mocks.getUser,
  createClient: mocks.createClient,
}));

import { GET as listGrants, POST as createGrant } from './grants/route';
import { POST as revokeGrant } from './grants/[id]/revoke/route';
import { POST as bootstrapAdmin } from './bootstrap/route';

const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const TEACHER_ID = '22222222-2222-4222-8222-222222222222';
const GRANT_ID = '33333333-3333-4333-8333-333333333333';
const SECRET = 'super-secret-bootstrap-token-2027';

function createSupabaseMock({
  hasCap = () => false,
  caps = [] as string[],
  aal = { currentLevel: 'aal1', nextLevel: 'aal1' },
  rpcResult = { data: GRANT_ID, error: null } as { data: unknown; error: { code?: string; message?: string } | null },
}: {
  hasCap?: (cap: string) => boolean;
  caps?: string[];
  aal?: { currentLevel: string; nextLevel: string };
  rpcResult?: { data: unknown; error: { code?: string; message?: string } | null };
} = {}) {
  const rpc = vi.fn(async (fn: string, args?: { p_capability?: string }) => {
    if (fn === 'has_admin_capability') return { data: hasCap(args?.p_capability ?? ''), error: null };
    if (fn === 'get_user_admin_capabilities') return { data: caps, error: null };
    if (fn === 'log_admin_security_read') return { data: null, error: null };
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
    return {
      select: () => ({ order: () => Promise.resolve({ data: [{ id: GRANT_ID }], error: null }) }),
    };
  });
  return {
    client: { rpc, from, auth: { mfa: { getAuthenticatorAssuranceLevel: vi.fn().mockResolvedValue({ data: aal }) } } },
    rpc,
  };
}

describe('AUT-05 admin API routes', () => {
  const originalSecret = process.env.ADMIN_BOOTSTRAP_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ADMIN_BOOTSTRAP_SECRET = SECRET;
    mocks.getUser.mockResolvedValue({ id: ADMIN_ID });
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.ADMIN_BOOTSTRAP_SECRET;
    else process.env.ADMIN_BOOTSTRAP_SECRET = originalSecret;
  });

  it('blocks teachers and manage_users-only admins with 403 on admin grant endpoints', async () => {
    mocks.createClient.mockResolvedValue(createSupabaseMock({ hasCap: () => false }).client);
    expect((await listGrants()).status).toBe(403);

    mocks.createClient.mockResolvedValue(
      createSupabaseMock({ hasCap: (cap) => cap === 'manage_users', caps: ['manage_users'] }).client,
    );
    const res = await createGrant(
      new Request('http://localhost/api/admin/grants', {
        method: 'POST',
        body: JSON.stringify({ granteeId: TEACHER_ID, capability: 'manage_users', reason: 'Staff help', confirmed: true }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it('audits reads for authorised admins and rejects unauthenticated requests with 401', async () => {
    mocks.getUser.mockResolvedValueOnce(null);
    expect((await listGrants()).status).toBe(401);

    const mock = createSupabaseMock({ hasCap: (cap) => cap === 'manage_admins', caps: ['manage_admins'] });
    mocks.createClient.mockResolvedValue(mock.client);
    const res = await listGrants();
    expect(res.status).toBe(200);
    expect(mock.rpc).toHaveBeenCalledWith('log_admin_security_read', {
      p_resource: 'api.admin.grants.list',
      p_meta: { count: 1 },
    });
  });

  it('blocks self-grant, enforces MFA when enrolled, and honours immediate revocation', async () => {
    const adminMock = createSupabaseMock({ hasCap: (cap) => cap === 'manage_admins', caps: ['manage_admins'] });
    mocks.createClient.mockResolvedValue(adminMock.client);
    const selfRes = await createGrant(
      new Request('http://localhost/api/admin/grants', {
        method: 'POST',
        body: JSON.stringify({ granteeId: ADMIN_ID, capability: 'manage_admins', reason: 'Self promote', confirmed: true }),
      }),
    );
    expect(selfRes.status).toBe(403);

    mocks.createClient.mockResolvedValue(
      createSupabaseMock({ hasCap: () => true, aal: { currentLevel: 'aal1', nextLevel: 'aal2' } }).client,
    );
    expect((await listGrants()).status).toBe(403);

    mocks.createClient.mockResolvedValue(createSupabaseMock({ hasCap: () => false }).client);
    expect((await listGrants()).status).toBe(403);
  });

  it('protects the final active administrator during revocation', async () => {
    mocks.createClient.mockResolvedValue(
      createSupabaseMock({
        hasCap: (cap) => cap === 'manage_admins',
        caps: ['manage_admins'],
        rpcResult: { data: null, error: { code: 'P0001', message: 'Cannot revoke the final active administrator' } },
      }).client,
    );
    const res = await revokeGrant(
      new Request(`http://localhost/api/admin/grants/${GRANT_ID}/revoke`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Leaving campus', confirmed: true }),
      }),
      { params: Promise.resolve({ id: GRANT_ID }) },
    );
    expect(res.status).toBe(409);
  });

  it('allows bootstrap once via server-only service_role fetch and blocks disabled, unconfigured, or replayed calls', async () => {
    const originalServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    try {
      delete process.env.ADMIN_BOOTSTRAP_SECRET;
      const disabled = await bootstrapAdmin(
        new Request('http://localhost/api/admin/bootstrap', { method: 'POST', body: JSON.stringify({ targetUserId: TEACHER_ID }) }),
      );
      expect(disabled.status).toBe(404);

      process.env.ADMIN_BOOTSTRAP_SECRET = SECRET;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      expect(
        (
          await bootstrapAdmin(
            new Request('http://localhost/api/admin/bootstrap', {
              method: 'POST',
              headers: { 'x-bootstrap-secret': 'wrong-secret-token-123456' },
              body: JSON.stringify({ targetUserId: TEACHER_ID }),
            }),
          )
        ).status,
      ).toBe(403);

      mocks.createClient.mockResolvedValue(createSupabaseMock().client);
      const missingKey = await bootstrapAdmin(
        new Request('http://localhost/api/admin/bootstrap', {
          method: 'POST',
          headers: { 'x-bootstrap-secret': SECRET },
          body: JSON.stringify({ targetUserId: TEACHER_ID }),
        }),
      );
      expect(missingKey.status).toBe(503);
      expect(fetchSpy).not.toHaveBeenCalled();

      process.env.SUPABASE_SERVICE_ROLE_KEY = 'server-only-service-role-test-key';
      fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify(5), { status: 200 }));
      const first = await bootstrapAdmin(
        new Request('http://localhost/api/admin/bootstrap', {
          method: 'POST',
          headers: { 'x-bootstrap-secret': SECRET },
          body: JSON.stringify({ targetUserId: TEACHER_ID }),
        }),
      );
      expect(first.status).toBe(200);
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringMatching(/\/rest\/v1\/rpc\/bootstrap_initial_admin$/),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer server-only-service-role-test-key',
          }),
        }),
      );

      fetchSpy.mockResolvedValueOnce(
        new Response(
          JSON.stringify({ code: 'P0001', message: 'Bootstrap has already been completed' }),
          { status: 400 },
        ),
      );
      const replay = await bootstrapAdmin(
        new Request('http://localhost/api/admin/bootstrap', {
          method: 'POST',
          headers: { 'x-bootstrap-secret': SECRET },
          body: JSON.stringify({ targetUserId: TEACHER_ID }),
        }),
      );
      expect(replay.status).toBe(409);
    } finally {
      fetchSpy.mockRestore();
      if (originalServiceKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      else process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceKey;
    }
  });
});
