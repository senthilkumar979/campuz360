'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient, getUser } from '@campuz360/auth/server';
import {
  RECOVERY_COOKIE_NAME,
  getClearedRecoveryCookieOptions,
  getPasswordValidationStatus,
} from '../../lib/password-reset';

function clearRecoveryCookie(cookieStore: Awaited<ReturnType<typeof cookies>>) {
  cookieStore.set(RECOVERY_COOKIE_NAME, '', getClearedRecoveryCookieOptions());
}

export async function updatePasswordAction(formData: FormData): Promise<void> {
  const cookieStore = await cookies();
  const hasRecoveryMarker = cookieStore.get(RECOVERY_COOKIE_NAME)?.value === '1';
  if (!hasRecoveryMarker) {
    redirect('/reset?status=invalid');
  }

  const user = await getUser();
  if (!user) {
    clearRecoveryCookie(cookieStore);
    redirect('/reset?status=expired');
  }

  const password = String(formData.get('password') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');
  const validationError = getPasswordValidationStatus(password, confirmPassword);
  if (validationError) {
    redirect(`/reset?status=${validationError}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const isExpiredSession =
      error.status === 401 ||
      error.status === 403 ||
      error.code === 'session_not_found' ||
      error.name === 'AuthSessionMissingError';
    if (isExpiredSession) {
      clearRecoveryCookie(cookieStore);
      redirect('/reset?status=expired');
    }
    redirect('/reset?status=update_failed');
  }

  clearRecoveryCookie(cookieStore);
  await supabase.auth.signOut();
  redirect('/reset?status=success');
}
