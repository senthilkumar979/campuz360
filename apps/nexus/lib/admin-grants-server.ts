import { createHash, timingSafeEqual } from 'node:crypto';
import { createClient, getUser } from '@campuz360/auth/server';
import type { AdminCapability, AdminGrantRow } from './admin-grants';

export type AdminAuthResult =
  | {
      ok: true;
      user: NonNullable<Awaited<ReturnType<typeof getUser>>>;
      supabase: Awaited<ReturnType<typeof createClient>>;
      capabilities: AdminCapability[];
    }
  | { ok: false; status: 401 | 403; error: string };

/**
 * Load the verified Supabase session user and fail closed unless profiles.is_active is true.
 * Replaces getActiveUser (not exported by @campuz360/auth/server on main).
 */
export async function getActiveSessionUser() {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('is_active')
    .eq('id', user.id)
    .maybeSingle();
  if (error || !profile || profile.is_active !== true) return null;
  return user;
}

/**
 * Resolve fresh admin capabilities from Postgres on every privileged request.
 * Never reads role claims from editable user_metadata or cached cookies.
 */
export async function getUserAdminCapabilities(userId: string): Promise<AdminCapability[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_user_admin_capabilities', {
    p_user_id: userId,
  });
  if (error || !Array.isArray(data)) return [];
  return data as AdminCapability[];
}

export async function requireAdminCapability(
  required: AdminCapability | AdminCapability[],
  campusScope: string | null = null,
): Promise<AdminAuthResult> {
  const user = await getActiveSessionUser();
  if (!user) {
    return { ok: false, status: 401, error: 'Authentication required for an active account.' };
  }

  const supabase = await createClient();

  // If the user has enrolled a verified MFA factor, require AAL2 for privileged admin operations.
  if (supabase.auth.mfa?.getAuthenticatorAssuranceLevel) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
      return { ok: false, status: 403, error: 'MFA verification (AAL2) is required.' };
    }
  }

  const requiredList = Array.isArray(required) ? required : [required];
  let isAllowed = false;

  for (const capability of requiredList) {
    const { data, error } = await supabase.rpc('has_admin_capability', {
      p_user_id: user.id,
      p_capability: capability,
      p_campus_scope: campusScope,
    });
    if (!error && data === true) {
      isAllowed = true;
      break;
    }
  }

  if (!isAllowed) {
    return { ok: false, status: 403, error: 'Insufficient administrator capability.' };
  }

  const capabilities = await getUserAdminCapabilities(user.id);
  return { ok: true, user, supabase, capabilities };
}

export function sanitizeSecurityReadPayload(
  resource: string,
  meta: Record<string, unknown> = {},
): { resource: string; meta: Record<string, unknown> } {
  const safeMeta = Object.fromEntries(
    Object.entries(meta).filter(([key]) => key !== 'resource'),
  );
  return {
    resource: (resource || 'unknown').slice(0, 120),
    meta: safeMeta,
  };
}

export async function recordAdminSecurityRead(
  supabase: Awaited<ReturnType<typeof createClient>>,
  resource: string,
  meta: Record<string, unknown> = {},
): Promise<void> {
  const payload = sanitizeSecurityReadPayload(resource, meta);
  await supabase.rpc('log_admin_security_read', {
    p_resource: payload.resource,
    p_meta: payload.meta,
  });
}

export async function listAdminGrants(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<{ data: AdminGrantRow[]; error: string | null }> {
  const { data, error } = await supabase
    .from('admin_permission_grants')
    .select(
      'id, grantor_id, grantee_id, capability, campus_scope, status, valid_from, valid_to, reason, revoked_by, revoked_at, revoke_reason, created_at',
    )
    .order('created_at', { ascending: false });

  if (error) return { data: [], error: error.message };
  return { data: (data ?? []) as AdminGrantRow[], error: null };
}

export function verifyBootstrapSecret(provided: string | null): boolean {
  const expected = process.env.ADMIN_BOOTSTRAP_SECRET;
  if (!expected || expected.length < 16 || !provided || provided.length < 16) return false;
  const expectedDigest = createHash('sha256').update(expected, 'utf8').digest();
  const providedDigest = createHash('sha256').update(provided, 'utf8').digest();
  return timingSafeEqual(expectedDigest, providedDigest);
}

export function mapAdminRpcError(error: { code?: string; message?: string } | null): {
  status: 400 | 403 | 404 | 409 | 500;
  code: string;
  message: string;
} {
  const msg = error?.message ?? '';
  if (error?.code === '42501') {
    if (msg.includes('Self-grant')) {
      return { status: 403, code: 'self_grant_blocked', message: 'You cannot grant admin capabilities to yourself.' };
    }
    return { status: 403, code: 'forbidden', message: 'You are not authorised for this action.' };
  }
  if (error?.code === '23505') {
    return { status: 409, code: 'duplicate_grant', message: 'An active grant already exists for this capability and scope.' };
  }
  if (error?.code === 'P0002') {
    return { status: 404, code: 'grant_not_found', message: 'The selected admin grant was not found.' };
  }
  if (error?.code === 'P0001') {
    if (msg.includes('final active administrator')) {
      return { status: 409, code: 'last_admin_protected', message: 'Cannot revoke the final active administrator. Follow the emergency recovery runbook.' };
    }
    if (msg.includes('already been completed') || msg.includes('already exists')) {
      return { status: 409, code: 'bootstrap_completed', message: 'Bootstrap is already completed and permanently disabled.' };
    }
  }
  if (error?.code === '22023') {
    return { status: 400, code: 'invalid_input', message: msg || 'Check the grant details and try again.' };
  }
  return { status: 500, code: 'action_failed', message: 'Could not complete the admin privilege change.' };
}
