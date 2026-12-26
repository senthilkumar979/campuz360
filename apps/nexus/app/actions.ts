'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { profileUpdateSchema } from '@campuz360/contracts';
import { NEXUS_LOGIN_PATH, shellUrl } from '@campuz360/auth';
import { createClient, getUser } from '@campuz360/auth/server';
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
      redirectTo: shellUrl(NEXUS_LOGIN_PATH),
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
  if (!user) return;
  const parsed = profileUpdateSchema.safeParse({
    displayName: formData.get('displayName'),
    phone: formData.get('phone') || undefined,
  });
  if (!parsed.success) return;

  const supabase = await createClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      display_name: parsed.data.displayName,
      phone: parsed.data.phone ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);
  if (error) return;
  revalidatePath('/nexus/profile');
  return;
}

export async function assignRoleAction(formData: FormData) {
  const user = await getUser();
  if (!user) return;
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc('has_permission', {
    p_user_id: user.id,
    p_permission: 'nexus.admin',
  });
  if (!allowed) return;

  const targetId = String(formData.get('userId'));
  const roleId = String(formData.get('roleId'));
  const moduleScope = String(formData.get('moduleScope') || '') || null;

  const { error } = await supabase.from('user_roles').insert({
    user_id: targetId,
    role_id: roleId,
    module_scope: moduleScope,
  });
  if (error) return;

  await supabase.from('audit_events').insert({
    actor_id: user.id,
    target_id: targetId,
    action: 'role.grant',
    meta: { roleId, moduleScope },
  });
  revalidatePath('/nexus/directory');
  revalidatePath('/nexus/admin/roles');
  return;
}

export async function suspendUserAction(formData: FormData) {
  const user = await getUser();
  if (!user) return;
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc('has_permission', {
    p_user_id: user.id,
    p_permission: 'nexus.admin',
  });
  if (!allowed) return;
  const targetId = String(formData.get('userId'));
  const { error } = await supabase.from('profiles').update({ is_active: false }).eq('id', targetId);
  if (error) return;
  await supabase.from('audit_events').insert({
    actor_id: user.id,
    target_id: targetId,
    action: 'user.suspend',
    meta: {},
  });
  revalidatePath('/nexus/directory');
  return;
}
