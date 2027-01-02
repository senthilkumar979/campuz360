import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ADMIN_CAPABILITIES,
  formatAdminCapability,
  getEffectiveGrantStatus,
  grantAdminSchema,
  revokeAdminSchema,
} from './admin-grants';
import {
  mapAdminRpcError,
  recordAdminSecurityRead,
  sanitizeSecurityReadPayload,
  verifyBootstrapSecret,
} from './admin-grants-server';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

describe('admin-grants schemas and helpers', () => {
  const originalSecret = process.env.ADMIN_BOOTSTRAP_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.ADMIN_BOOTSTRAP_SECRET;
    else process.env.ADMIN_BOOTSTRAP_SECRET = originalSecret;
  });

  it('exposes all five granular capabilities with readable labels', () => {
    expect(ADMIN_CAPABILITIES).toEqual([
      'manage_admins',
      'manage_users',
      'assign_roles',
      'manage_organisation',
      'view_security_audit',
    ]);
    expect(formatAdminCapability('manage_admins')).toBe('Manage administrators');
    expect(formatAdminCapability('view_security_audit')).toBe('View security audit');
    expect(formatAdminCapability('custom_cap')).toBe('custom_cap');
  });

  it('validates grant inputs including confirmation, reason, and validity window', () => {
    const valid = grantAdminSchema.safeParse({
      granteeId: VALID_UUID,
      capability: 'manage_users',
      campusScope: 'north',
      validFrom: '2027-01-01T00:00:00.000Z',
      validTo: '2027-02-01T00:00:00.000Z',
      reason: 'Approved by principal',
      confirmed: true,
    });
    expect(valid.success).toBe(true);

    expect(
      grantAdminSchema.safeParse({
        granteeId: VALID_UUID,
        capability: 'manage_users',
        reason: 'Approved by principal',
        confirmed: false,
      }).success,
    ).toBe(false);

    expect(
      grantAdminSchema.safeParse({
        granteeId: VALID_UUID,
        capability: 'manage_users',
        validFrom: '2027-03-01T00:00:00.000Z',
        validTo: '2027-02-01T00:00:00.000Z',
        reason: 'Approved by principal',
        confirmed: true,
      }).success,
    ).toBe(false);

    expect(
      revokeAdminSchema.safeParse({ grantId: VALID_UUID, reason: 'ok', confirmed: true }).success,
    ).toBe(false);
  });

  it('computes effective grant status from status and time window', () => {
    const now = Date.parse('2027-01-10T00:00:00.000Z');
    expect(getEffectiveGrantStatus({ status: 'revoked', valid_from: '2027-01-01T00:00:00Z', valid_to: null }, now)).toBe('revoked');
    expect(getEffectiveGrantStatus({ status: 'active', valid_from: '2027-01-12T00:00:00Z', valid_to: null }, now)).toBe('scheduled');
    expect(getEffectiveGrantStatus({ status: 'active', valid_from: '2027-01-01T00:00:00Z', valid_to: '2027-01-09T00:00:00Z' }, now)).toBe('expired');
    expect(getEffectiveGrantStatus({ status: 'active', valid_from: '2027-01-01T00:00:00Z', valid_to: '2027-01-20T00:00:00Z' }, now)).toBe('active');
  });

  it('verifies bootstrap secrets safely and rejects missing or short values', () => {
    delete process.env.ADMIN_BOOTSTRAP_SECRET;
    expect(verifyBootstrapSecret('a-very-long-bootstrap-secret-1234')).toBe(false);

    process.env.ADMIN_BOOTSTRAP_SECRET = 'short';
    expect(verifyBootstrapSecret('short')).toBe(false);

    process.env.ADMIN_BOOTSTRAP_SECRET = 'a-very-long-bootstrap-secret-1234';
    expect(verifyBootstrapSecret('wrong-secret-value-1234567890')).toBe(false);
    expect(verifyBootstrapSecret('a-very-long-bootstrap-secret-1234')).toBe(true);
  });

  it('maps database RPC errors to safe HTTP status codes and messages', () => {
    expect(mapAdminRpcError({ code: '42501', message: 'Self-grant not allowed' })).toMatchObject({
      status: 403,
      code: 'self_grant_blocked',
    });
    expect(mapAdminRpcError({ code: '23505' })).toMatchObject({ status: 409, code: 'duplicate_grant' });
    expect(mapAdminRpcError({ code: 'P0001', message: 'Cannot revoke the final active administrator' })).toMatchObject({
      status: 409,
      code: 'last_admin_protected',
    });
    expect(mapAdminRpcError({ code: 'P0001', message: 'Bootstrap has already been completed' })).toMatchObject({
      status: 409,
      code: 'bootstrap_completed',
    });
  });

  it('prevents caller metadata from overwriting resource and truncates to 120 chars', async () => {
    const longResource = 'a'.repeat(160);
    const cleaned = sanitizeSecurityReadPayload(longResource, {
      resource: 'spoofed.resource',
      count: 7,
    });
    expect(cleaned.resource).toHaveLength(120);
    expect(cleaned.meta).toEqual({ count: 7 });
    expect('resource' in cleaned.meta).toBe(false);
    expect(sanitizeSecurityReadPayload('', {}).resource).toBe('unknown');

    const rpc = vi.fn().mockResolvedValue({ error: null });
    await recordAdminSecurityRead({ rpc } as never, 'page.admin.audit', {
      resource: 'spoofed',
      eventCount: 3,
    });
    expect(rpc).toHaveBeenCalledWith('log_admin_security_read', {
      p_resource: 'page.admin.audit',
      p_meta: { eventCount: 3 },
    });
  });

  it('hardens bootstrap active-caller check, audit insert allowlist, and log resource merge in SQL', () => {
    const sql = readFileSync(
      resolve(process.cwd(), '../../supabase/migrations/20270102134000_nexus_admin_security_hardening.sql'),
      'utf8',
    );
    expect(sql).toContain('where id = auth.uid() and is_active = true');
    expect(sql).toContain("action not like 'admin.%'");
    expect(sql).toContain("action in ('user.suspend', 'user.unsuspend')");
    expect(sql).toContain("v_safe_meta || jsonb_build_object('resource', left(coalesce(p_resource, 'unknown'), 120))");
    expect(sql).toContain('revoke execute on function public.bootstrap_initial_admin(uuid, text, text) from public, anon, authenticated;');
    expect(sql).toContain('grant execute on function public.bootstrap_initial_admin(uuid, text, text) to service_role;');
    expect(sql).toContain('revoke execute on function public.log_admin_security_read(text, jsonb) from public, anon;');

    const revokeSql = readFileSync(
      resolve(process.cwd(), '../../supabase/migrations/20270102182000_nexus_revoke_bootstrap_exec.sql'),
      'utf8',
    );
    expect(revokeSql).toContain(
      'revoke execute on function public.bootstrap_initial_admin(uuid, text, text) from public, anon, authenticated;',
    );
    expect(revokeSql).toContain(
      'grant execute on function public.bootstrap_initial_admin(uuid, text, text) to service_role;',
    );
    expect(revokeSql).toContain("auth.role() = 'service_role'");
    expect(revokeSql).toContain('auth.uid() is null and auth.role() is null');

    const backfillSql = readFileSync(
      resolve(process.cwd(), '../../supabase/migrations/20270102182500_nexus_backfill_platform_admin_grants.sql'),
      'utf8',
    );
    expect(backfillSql).toContain("where r.key = 'platform_admin'");
    expect(backfillSql).toContain('and ur.org_unit_id is null');
    expect(backfillSql).toContain('and ur.module_scope is null');
    expect(backfillSql).toContain('and pr.is_active = true');
    expect(backfillSql).toContain("insert into public.audit_events");
    expect(backfillSql).toContain('update public.admin_bootstrap_state');
  });
});
