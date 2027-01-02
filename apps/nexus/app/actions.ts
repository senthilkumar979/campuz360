'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { profileUpdateSchema } from '@campuz360/contracts';
import { shellUrl } from '@campuz360/auth';
import { createClient, getUser } from '@campuz360/auth/server';
import { campusFail, campusNowIso, campusOk } from '@campuz360/ui';
import { requireAdminCapability } from '@/lib/admin-grants-server';
import {
  buildLoginFeedbackUrl,
  mapAuthErrorCode,
  validateCredentials,
  validateResetEmail,
} from '../lib/auth-feedback';

export async function signInAction(formData: FormData): Promise<void> {
  const check = validateCredentials(formData.get('email'), formData.get('password'));
  if (!check.ok) redirect(buildLoginFeedbackUrl({ flow: 'signin', error: 'invalid_input', fields: check.fields }));
  let authError: unknown = null;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword(check.data);
    authError = error;
  } catch (err) {
    authError = err;
  }
  if (authError) redirect(buildLoginFeedbackUrl({ flow: 'signin', error: mapAuthErrorCode('signin', authError) }));
  redirect('/');
}

export async function signUpAction(formData: FormData): Promise<void> {
  const check = validateCredentials(formData.get('email'), formData.get('password'));
  if (!check.ok) redirect(buildLoginFeedbackUrl({ flow: 'signup', error: 'invalid_input', fields: check.fields }));
  const displayName = String(formData.get('displayName') ?? '').trim();
  let authError: unknown = null;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signUp({
      email: check.data.email,
      password: check.data.password,
      options: { data: { display_name: displayName || undefined } },
    });
    authError = error;
  } catch (err) {
    authError = err;
  }
  if (authError) redirect(buildLoginFeedbackUrl({ flow: 'signup', error: mapAuthErrorCode('signup', authError) }));
  redirect('/');
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

export async function resetPasswordAction(formData: FormData): Promise<void> {
  const check = validateResetEmail(formData.get('email'));
  if (!check.ok) redirect(buildLoginFeedbackUrl({ flow: 'reset', error: 'invalid_input', fields: check.fields }));
  let authError: unknown = null;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(check.email, {
      redirectTo: shellUrl('/nexus/reset'),
    });
    authError = error;
  } catch (err) {
    authError = err;
  }
  if (authError) redirect(buildLoginFeedbackUrl({ flow: 'reset', error: mapAuthErrorCode('reset', authError) }));
  redirect(buildLoginFeedbackUrl({ flow: 'reset', status: 'reset_sent' }));
}

export async function updateProfileAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const parsed = profileUpdateSchema.safeParse({
    displayName: formData.get('displayName'),
    phone: formData.get('phone') || undefined,
  });
  if (!parsed.success) return campusFail('Could not save profile', 'Check the display name and phone.');

  const supabase = await createClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      display_name: parsed.data.displayName,
      phone: parsed.data.phone ?? null,
      updated_at: campusNowIso(),
    })
    .eq('id', user.id);
  if (error) return campusFail('Could not save profile', 'Please try again in a moment.');
  revalidatePath('/nexus/profile');
  return campusOk('Profile saved', { description: 'Your campus identity details are updated.' });
}

export async function assignRoleAction(formData: FormData) {
  const auth = await requireAdminCapability(['assign_roles', 'manage_admins']);
  if (!auth.ok) {
    return campusFail('Not allowed', 'Only active admins with assign_roles or manage_admins can grant roles.');
  }
  const { user, supabase, capabilities } = auth;

  const targetId = String(formData.get('userId') ?? '');
  const roleId = String(formData.get('roleId') ?? '');
  const moduleScope = String(formData.get('moduleScope') || '') || null;
  if (!z.string().uuid().safeParse(targetId).success || !z.string().uuid().safeParse(roleId).success) {
    return campusFail('Could not grant role', 'Choose a valid user and role.');
  }

  const { data: role } = await supabase.from('roles').select('key').eq('id', roleId).maybeSingle();
  if (role?.key === 'platform_admin' && !capabilities.includes('manage_admins')) {
    return campusFail('Not allowed', 'Global manage_admins capability is required to assign platform_admin.');
  }

  const { error } = await supabase.from('user_roles').insert({
    user_id: targetId,
    role_id: roleId,
    module_scope: moduleScope,
  });
  if (error) return campusFail('Could not grant role', 'Please try again in a moment.');

  const { error: auditError } = await supabase.from('audit_events').insert({
    actor_id: user.id,
    target_id: targetId,
    action: 'role.grant',
    meta: { roleId, moduleScope },
  });
  revalidatePath('/nexus/directory');
  revalidatePath('/nexus/admin/roles');
  if (auditError) {
    return campusOk('Role granted', {
      tone: 'warning',
      description: 'The role was granted, but the audit entry could not be recorded.',
    });
  }
  return campusOk('Role granted', { description: 'The directory and role list are updated.' });
}

const suspendUserSchema = z.object({ userId: z.string().uuid() });

export async function suspendUserAction(formData: FormData) {
  const auth = await requireAdminCapability('manage_users');
  if (!auth.ok) return campusFail('Not allowed', 'Only active admins with manage_users can suspend accounts.');
  const { user, supabase } = auth;
  const parsed = suspendUserSchema.safeParse({ userId: formData.get('userId') });
  if (!parsed.success || parsed.data.userId === user.id) {
    return campusFail('Could not suspend account');
  }
  const targetId = parsed.data.userId;

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ is_active: false })
    .eq('id', targetId);
  if (updateError) {
    if (updateError.code === 'P0001') {
      return campusFail(
        'Cannot suspend the final active administrator',
        'Grant manage_admins to another active account first.',
      );
    }
    return campusFail('Could not suspend account');
  }

  const { error: auditError } = await supabase.from('audit_events').insert({
    actor_id: user.id,
    target_id: targetId,
    action: 'user.suspend',
    meta: {},
  });
  revalidatePath('/nexus/directory');
  if (auditError) {
    return campusOk('Account suspended', {
      tone: 'warning',
      description: 'The account is suspended, but the audit entry could not be recorded.',
    });
  }
  return campusOk('Account suspended', { tone: 'warning', description: 'The person can no longer sign in.' });
}
