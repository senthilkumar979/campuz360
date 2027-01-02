'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient, getUser } from '@campuz360/auth/server';
import { campusFail, campusNowIso, campusOk } from '@campuz360/ui';
import { requireAdminCapability } from '@/lib/admin-grants-server';

const unsuspendUserSchema = z.object({
  userId: z.string().uuid(),
});

const revokeRoleSchema = z.object({
  userRoleId: z.string().uuid(),
});

const LAST_PLATFORM_ADMIN_MESSAGE = "You can't remove the last Platform Admin.";

export async function unsuspendUserAction(formData: FormData) {
  const parsed = unsuspendUserSchema.safeParse({
    userId: formData.get('userId'),
  });
  if (!parsed.success) return campusFail('Could not unsuspend account', 'Choose a valid user.');

  const auth = await requireAdminCapability('manage_users');
  if (!auth.ok) {
    if (auth.status === 401) return campusFail('Sign in required');
    return campusFail('Not allowed', 'Only active admins with manage_users can unsuspend accounts.');
  }

  const targetId = parsed.data.userId;
  if (targetId === auth.user.id) return campusFail('Could not unsuspend account', 'You cannot unsuspend your own account.');

  const { supabase, user } = auth;
  const { data: updated, error } = await supabase
    .from('profiles')
    .update({
      is_active: true,
      updated_at: campusNowIso(),
    })
    .eq('id', targetId)
    .eq('is_active', false)
    .select('id')
    .maybeSingle();
  if (error || !updated) return campusFail('Could not unsuspend account', 'The account may already be active.');

  const { error: auditError } = await supabase.from('audit_events').insert({
    actor_id: user.id,
    target_id: targetId,
    action: 'user.unsuspend',
    meta: {},
  });

  revalidatePath('/directory');
  revalidatePath('/');
  if (auditError) {
    return campusOk('Account unsuspended', {
      tone: 'warning',
      description: 'The account is active again, but the audit entry could not be recorded.',
    });
  }
  return campusOk('Account unsuspended', { description: 'The person can sign in again.' });
}

export async function revokeRoleAction(formData: FormData) {
  const parsed = revokeRoleSchema.safeParse({
    userRoleId: formData.get('userRoleId'),
  });
  if (!parsed.success) return campusFail('Could not revoke role', 'Choose a valid role assignment.');

  const user = await getUser();
  if (!user) return campusFail('Sign in required');

  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc('has_permission', {
    p_user_id: user.id,
    p_permission: 'nexus.admin',
  });
  if (!allowed) return campusFail('Not allowed', 'Only active Nexus admins can revoke roles.');

  const { data, error } = await supabase.rpc('nexus_revoke_role', {
    p_user_role_id: parsed.data.userRoleId,
  });
  if (error) {
    if (error.message?.includes(LAST_PLATFORM_ADMIN_MESSAGE)) {
      return campusFail(LAST_PLATFORM_ADMIN_MESSAGE, 'At least one active Platform Admin must remain.');
    }
    if (error.code === '42501') {
      return campusFail('Not allowed', 'Only active Nexus admins can revoke roles.');
    }
    if (error.code === 'P0002') {
      return campusFail('Role assignment not found', 'It may have already been revoked.');
    }
    return campusFail('Could not revoke role', 'Please try again in a moment.');
  }

  const revokedRoleName =
    data && typeof data === 'object' && 'roleName' in data && typeof data.roleName === 'string' && data.roleName.trim()
      ? data.roleName.trim()
      : null;

  revalidatePath('/directory');
  revalidatePath('/admin/audit');
  return campusOk('Role revoked', {
    description: revokedRoleName
      ? `${revokedRoleName} was removed from this account.`
      : 'The role assignment has been removed.',
  });
}
