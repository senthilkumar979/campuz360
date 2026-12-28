import { Badge, Button, Card } from '@campuz360/ui';
import { NEXUS_LOGIN_PATH } from '@campuz360/auth';
import { PasswordField } from '../../components/auth/password-field';
import { updatePasswordAction } from './actions';

const FORGOT_PASSWORD_HREF = '/nexus/forgot-password';

export function ResetSuccessView() {
  return (
    <Card accent="#00b3ee" role="status" className="shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)]">
      <Badge tone="success">Success</Badge>
      <p className="mt-3 text-sm text-ink">
        Your password has been updated. Please sign in with your new password.
      </p>
      <Button asChild className="mt-5 w-full" size="lg">
        <a href={NEXUS_LOGIN_PATH}>Continue to sign in</a>
      </Button>
    </Card>
  );
}

export function ResetInvalidView({ isExpired }: { isExpired: boolean }) {
  return (
    <Card accent="#00b3ee" role="alert" className="shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)]">
      <Badge tone="accent">{isExpired ? 'Link expired' : 'Invalid link'}</Badge>
      <p className="mt-3 text-sm text-ink">
        This password reset link is invalid or has expired. Request a new reset email to continue.
      </p>
      <Button asChild className="mt-5 w-full" size="lg">
        <a href={FORGOT_PASSWORD_HREF}>Request a new reset email</a>
      </Button>
    </Card>
  );
}

export function ResetPasswordForm({ formError }: { formError: string | null }) {
  return (
    <Card accent="#00b3ee" className="shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)]">
      {formError ? (
        <div className="mb-4 space-y-1 rounded-2xl border border-line bg-bg p-3" role="alert">
          <Badge tone="accent">Check password</Badge>
          <p className="text-sm text-ink">{formError}</p>
        </div>
      ) : null}
      <form action={updatePasswordAction} className="space-y-4">
        <PasswordField
          id="password"
          name="password"
          label="New password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="At least 8 characters"
        />
        <PasswordField
          id="confirmPassword"
          name="confirmPassword"
          label="Confirm new password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="Re-enter your new password"
        />
        <Button type="submit" className="w-full" size="lg">
          Update password
        </Button>
      </form>
    </Card>
  );
}
