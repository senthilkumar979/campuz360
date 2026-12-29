import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NEXUS_LOGIN_PATH } from '@campuz360/auth';
import { getUser } from '@campuz360/auth/server';
import { Badge, Button, CampusFlashToasts, Card, Input, Label, Logo } from '@campuz360/ui';
import {
  RECOVERY_COOKIE_NAME,
  classifyResetParams,
  getResetFormError,
  type ResetSearchParams,
} from '../../lib/password-reset';
import { updatePasswordAction } from './actions';
import { RecoveryHashHandler } from './recovery-hash-handler';

const FORGOT_PASSWORD_HREF = `${NEXUS_LOGIN_PATH}#forgot-password`;

function ResetHeader({ heading }: { heading: string }) {
  return (
    <div className="flex items-center gap-3">
      <Logo />
      <div>
        <Badge>Nexus</Badge>
        <h1 className="text-3xl font-extrabold tracking-tight">{heading}</h1>
      </div>
    </div>
  );
}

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
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-12">
        <RecoveryHashHandler />
        <CampusFlashToasts
          message="Password updated"
          description="Sign in with your new password."
        />
        <ResetHeader heading="Password updated" />
        <Card accent="#00b3ee" role="status">
          <Badge tone="success">Success</Badge>
          <p className="mt-3 text-sm text-ink">
            Your password has been updated. Please sign in with your new password.
          </p>
          <Button asChild className="mt-5 w-full">
            <a href={NEXUS_LOGIN_PATH}>Continue to sign in</a>
          </Button>
        </Card>
      </main>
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
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-12">
        <RecoveryHashHandler />
        <ResetHeader heading="Reset link unavailable" />
        <Card accent="#00b3ee" role="alert">
          <Badge tone="accent">{isExpired ? 'Link expired' : 'Invalid link'}</Badge>
          <p className="mt-3 text-sm text-ink">
            This password reset link is invalid or has expired. Request a new reset email to
            continue.
          </p>
          <Button asChild className="mt-5 w-full">
            <a href={FORGOT_PASSWORD_HREF}>Request a new reset email</a>
          </Button>
        </Card>
        <p className="text-center text-sm text-mut">
          <a href={NEXUS_LOGIN_PATH} className="text-blue">
            Back to sign in
          </a>
        </p>
      </main>
    );
  }

  const formError = getResetFormError(intent.status);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-12">
      <RecoveryHashHandler />
      <ResetHeader heading="Set new password" />
      <Card accent="#00b3ee">
        {formError ? (
          <div className="mb-4 space-y-1 rounded-xl border border-line bg-bg p-3" role="alert">
            <Badge tone="accent">Check password</Badge>
            <p className="text-sm text-ink">{formError}</p>
          </div>
        ) : null}
        <form action={updatePasswordAction} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="At least 8 characters"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Re-enter your new password"
            />
          </div>
          <Button type="submit" className="w-full">
            Update password
          </Button>
        </form>
      </Card>
      <p className="text-center text-sm text-mut">
        <a href={NEXUS_LOGIN_PATH} className="text-blue">
          Back to sign in
        </a>
      </p>
    </main>
  );
}
