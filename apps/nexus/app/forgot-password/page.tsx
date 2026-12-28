import { CampusFlashToasts } from '@campuz360/ui';
import { AuthFooterLinks } from '../../components/auth/auth-footer-links';
import { AuthShell } from '../../components/auth/auth-shell';
import { parseLoginFeedback, type LoginSearchParams } from '../../lib/auth-feedback';
import { ForgotPasswordForm } from './forgot-password-form';

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<LoginSearchParams>;
}) {
  const params = await searchParams;
  const feedback = parseLoginFeedback({ ...params, flow: params.flow ?? 'reset' });
  const resetFeedback = feedback?.flow === 'reset' ? feedback : null;

  return (
    <AuthShell
      kicker="Nexus"
      title="Forgot password"
      description="Enter your campus email and we will send a reset link if an account matches."
      footer={<AuthFooterLinks primaryHref="/nexus/login" primaryLabel="Back to sign in" />}
    >
      <CampusFlashToasts
        message={resetFeedback?.status === 'reset_sent' ? resetFeedback.message : null}
        tone="info"
        clearHref="/nexus/forgot-password?flow=reset"
      />
      <ForgotPasswordForm feedback={resetFeedback} />
    </AuthShell>
  );
}
