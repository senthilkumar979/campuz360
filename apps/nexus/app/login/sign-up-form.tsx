'use client';

import { Button, Input, Label } from '@campuz360/ui';
import { AuthAlert, FieldError, fieldA11y } from '../../components/auth/auth-alert';
import { PasswordField } from '../../components/auth/password-field';
import type { AuthFeedback } from '../../lib/auth-feedback';
import { signUpAction } from '../actions';

export function SignUpForm({
  feedback,
  displayName,
  email,
  onDisplayNameChange,
  onEmailChange,
}: {
  feedback: AuthFeedback | null;
  displayName: string;
  email: string;
  onDisplayNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
}) {
  return (
    <>
      <AuthAlert feedback={feedback} flow="signup" />
      <form action={signUpAction} noValidate className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="displayName">Display name</Label>
          <Input
            id="displayName"
            name="displayName"
            autoComplete="name"
            placeholder="How your name appears on campus"
            value={displayName}
            onChange={(event) => onDisplayNameChange(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="signup-email">Campus email</Label>
          <Input
            id="signup-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@campus.edu"
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            {...fieldA11y(feedback, 'signup', 'email')}
          />
          <FieldError feedback={feedback} flow="signup" field="email" id="signup-email-error" />
        </div>
        <div className="space-y-2">
          <PasswordField
            id="signup-password"
            name="password"
            label="Password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            {...fieldA11y(feedback, 'signup', 'password')}
          />
          <FieldError feedback={feedback} flow="signup" field="password" id="signup-password-error" />
        </div>
        <Button type="submit" className="w-full" size="lg">
          Sign up
        </Button>
      </form>
    </>
  );
}
