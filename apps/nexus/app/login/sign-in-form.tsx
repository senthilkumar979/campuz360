'use client';

import { Button, Input, Label } from '@campuz360/ui';
import { AuthAlert, FieldError, fieldA11y } from '../../components/auth/auth-alert';
import { PasswordField } from '../../components/auth/password-field';
import type { AuthFeedback } from '../../lib/auth-feedback';
import { signInAction } from '../actions';

export function SignInForm({
  feedback,
  email,
  onEmailChange,
}: {
  feedback: AuthFeedback | null;
  email: string;
  onEmailChange: (value: string) => void;
}) {
  return (
    <>
      <AuthAlert feedback={feedback} flow="signin" />
      <form action={signInAction} noValidate className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Campus email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="username"
            placeholder="you@campus.edu"
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            {...fieldA11y(feedback, 'signin', 'email')}
          />
          <FieldError feedback={feedback} flow="signin" field="email" id="signin-email-error" />
        </div>
        <div className="space-y-2">
          <PasswordField
            id="password"
            name="password"
            label="Password"
            required
            minLength={8}
            autoComplete="current-password"
            {...fieldA11y(feedback, 'signin', 'password')}
          />
          <FieldError feedback={feedback} flow="signin" field="password" id="signin-password-error" />
          <div className="flex justify-end">
            <a href="/nexus/forgot-password" className="text-xs font-semibold text-blue">
              Forgot password?
            </a>
          </div>
        </div>
        <Button type="submit" className="w-full" size="lg">
          Sign in
        </Button>
      </form>
    </>
  );
}
