'use client';

import { useState } from 'react';
import { Button, Card, Input, Label } from '@campuz360/ui';
import { AuthAlert } from '../../components/auth/auth-alert';
import type { AuthFeedback } from '../../lib/auth-feedback';
import { resetPasswordAction } from '../actions';

export function ForgotPasswordForm({ feedback }: { feedback: AuthFeedback | null }) {
  const [email, setEmail] = useState('');
  const hasFieldError = Boolean(feedback?.flow === 'reset' && feedback.fields.includes('email'));

  return (
    <Card accent="#00b3ee" className="shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)]">
      <AuthAlert feedback={feedback} flow="reset" id="reset-alert" />
      <form action={resetPasswordAction} noValidate className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="reset-email">Campus email</Label>
          <Input
            id="reset-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@campus.edu"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={hasFieldError || undefined}
            aria-describedby={
              hasFieldError ? 'reset-email-error' : feedback?.flow === 'reset' && feedback.error ? 'reset-alert' : undefined
            }
          />
          {hasFieldError ? (
            <p id="reset-email-error" role="alert" className="text-xs font-medium text-danger">
              Enter a valid email address.
            </p>
          ) : null}
        </div>
        <Button type="submit" className="w-full" size="lg">
          Send reset link
        </Button>
      </form>
      <p className="mt-3 text-xs text-mut">We never reveal whether an email exists.</p>
    </Card>
  );
}
