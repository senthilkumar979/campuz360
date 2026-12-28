import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NEXUS_LOGIN_PATH } from '@campuz360/auth';
import { getUser } from '@campuz360/auth/server';
import { CampusFlashToasts } from '@campuz360/ui';
import { AuthFooterLinks } from '../../components/auth/auth-footer-links';
import { AuthShell } from '../../components/auth/auth-shell';
import {
  RECOVERY_COOKIE_NAME,
  classifyResetParams,
  getResetFormError,
  type ResetSearchParams,
} from '../../lib/password-reset';
import { RecoveryHashHandler } from './recovery-hash-handler';
import { ResetInvalidView, ResetPasswordForm, ResetSuccessView } from './reset-views';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<ResetSearchParams>;
}) {
  const params = await searchParams;
  const intent = classifyResetParams(params);

  if (intent.kind === 'callback') {
    redirect(`/reset/callback?${intent.query}`);
  }

  if (intent.kind === 'page' && intent.status === 'success') {
    return (
      <AuthShell
        kicker="Nexus"
        title="Password updated"
        description="Your campus password is ready. Sign in with the new credentials."
        footer={<AuthFooterLinks primaryHref={NEXUS_LOGIN_PATH} primaryLabel="Back to sign in" />}
      >
        <RecoveryHashHandler />
        <CampusFlashToasts message="Password updated" description="Sign in with your new password." />
        <ResetSuccessView />
      </AuthShell>
    );
  }

  const cookieStore = await cookies();
  const hasRecoveryMarker = cookieStore.get(RECOVERY_COOKIE_NAME)?.value === '1';
  const user = hasRecoveryMarker ? await getUser() : null;
  const isInvalidLink =
    intent.kind === 'error' ||
    intent.status === 'invalid' ||
    intent.status === 'expired' ||
    !hasRecoveryMarker ||
    !user;

  if (isInvalidLink) {
    const isExpired = intent.kind === 'page' && intent.status === 'expired';
    return (
      <AuthShell
        kicker="Nexus"
        title="Reset link unavailable"
        description="Request a fresh email if you still need to choose a new password."
        footer={<AuthFooterLinks primaryHref={NEXUS_LOGIN_PATH} primaryLabel="Back to sign in" />}
      >
        <RecoveryHashHandler />
        <ResetInvalidView isExpired={isExpired} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      kicker="Nexus"
      title="Set new password"
      description="Choose a password with at least 8 characters, then confirm it before you continue."
      footer={<AuthFooterLinks primaryHref={NEXUS_LOGIN_PATH} primaryLabel="Back to sign in" />}
    >
      <RecoveryHashHandler />
      <ResetPasswordForm formError={getResetFormError(intent.status)} />
    </AuthShell>
  );
}
