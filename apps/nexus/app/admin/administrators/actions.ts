'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { campusDateTimeLocalToZoneIso } from '@campuz360/ui';
import { grantAdminSchema, revokeAdminSchema } from '@/lib/admin-grants';
import { mapAdminRpcError, requireAdminCapability } from '@/lib/admin-grants-server';

const ADMINS_PATH = '/admin/administrators';
const ADMINS_REVALIDATE_PATH = '/nexus/admin/administrators';

function redirectWith(type: 'error' | 'success', code: string): never {
  redirect(`${ADMINS_PATH}?${type}=${encodeURIComponent(code)}`);
}

function toOptionalIso(raw: FormDataEntryValue | null): string | undefined {
  const value = String(raw ?? '').trim();
  if (!value) return undefined;
  return campusDateTimeLocalToZoneIso(value) ?? value;
}

export async function grantAdminCapabilityAction(formData: FormData): Promise<void> {
  const auth = await requireAdminCapability('manage_admins');
  if (!auth.ok) {
    if (auth.status === 401) redirect('/login');
    redirectWith('error', 'forbidden');
  }

  const parsed = grantAdminSchema.safeParse({
    granteeId: String(formData.get('granteeId') ?? ''),
    capability: String(formData.get('capability') ?? ''),
    campusScope: String(formData.get('campusScope') ?? ''),
    validFrom: toOptionalIso(formData.get('validFrom')),
    validTo: toOptionalIso(formData.get('validTo')),
    reason: String(formData.get('reason') ?? ''),
    confirmed: formData.get('confirmed') === 'true',
  });

  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    if (field === 'confirmed') redirectWith('error', 'confirmation_required');
    if (field === 'reason') redirectWith('error', 'invalid_reason');
    redirectWith('error', 'invalid_input');
  }

  if (parsed.data.granteeId === auth.user.id) {
    redirectWith('error', 'self_grant_blocked');
  }

  const { error } = await auth.supabase.rpc('grant_admin_capability', {
    p_grantee_id: parsed.data.granteeId,
    p_capability: parsed.data.capability,
    p_reason: parsed.data.reason,
    p_campus_scope: parsed.data.campusScope,
    p_valid_from: parsed.data.validFrom ?? new Date().toISOString(),
    p_valid_to: parsed.data.validTo,
  });

  if (error) {
    redirectWith('error', mapAdminRpcError(error).code);
  }

  revalidatePath(ADMINS_PATH);
  revalidatePath(ADMINS_REVALIDATE_PATH);
  redirectWith('success', 'grant_created');
}

export async function revokeAdminCapabilityAction(formData: FormData): Promise<void> {
  const auth = await requireAdminCapability('manage_admins');
  if (!auth.ok) {
    if (auth.status === 401) redirect('/login');
    redirectWith('error', 'forbidden');
  }

  const parsed = revokeAdminSchema.safeParse({
    grantId: String(formData.get('grantId') ?? ''),
    reason: String(formData.get('reason') ?? ''),
    confirmed: formData.get('confirmed') === 'true',
  });

  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    if (field === 'confirmed') redirectWith('error', 'confirmation_required');
    if (field === 'reason') redirectWith('error', 'invalid_reason');
    redirectWith('error', 'invalid_input');
  }

  const { error } = await auth.supabase.rpc('revoke_admin_capability', {
    p_grant_id: parsed.data.grantId,
    p_reason: parsed.data.reason,
  });

  if (error) {
    redirectWith('error', mapAdminRpcError(error).code);
  }

  revalidatePath(ADMINS_PATH);
  revalidatePath(ADMINS_REVALIDATE_PATH);
  redirectWith('success', 'grant_revoked');
}
