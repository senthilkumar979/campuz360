'use client';

import { useState } from 'react';
import { Button, Card, Input, Label } from '@campuz360/ui';
import { FIELD_ERROR_MESSAGES, type AuthFeedback, type AuthField, type AuthFlow } from '../../lib/auth-feedback';
import { resetPasswordAction, signInAction, signUpAction } from '../actions';

function FlowAlert({ feedback, flow, id }: { feedback: AuthFeedback | null; flow: AuthFlow; id?: string }) {
  if (!feedback || feedback.flow !== flow) return null;
  const isStatus = Boolean(feedback.status);
  return (
    <p
      id={id}
      role={isStatus ? 'status' : 'alert'}
      className={
        isStatus
          ? 'mb-3 rounded-xl border border-success/30 bg-[#e3f7ec] px-3 py-2 text-xs font-medium text-success'
          : 'mb-3 rounded-xl border border-danger/30 bg-[#fde8ee] px-3 py-2 text-xs font-medium text-danger'
      }
    >
      {feedback.message}
    </p>
  );
}

function FieldError({ feedback, flow, field, id }: { feedback: AuthFeedback | null; flow: AuthFlow; field: AuthField; id: string }) {
  if (!feedback || feedback.flow !== flow || !feedback.fields.includes(field)) return null;
  return (
    <p id={id} role="alert" className="text-xs font-medium text-danger">
      {FIELD_ERROR_MESSAGES[field]}
    </p>
  );
}

export function LoginForms({ feedback }: { feedback: AuthFeedback | null }) {
  const [signInEmail, setSignInEmail] = useState('');
  const [signUpName, setSignUpName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const hasFieldError = (flow: AuthFlow, field: AuthField) =>
    Boolean(feedback?.flow === flow && feedback.fields.includes(field));
  const fieldA11y = (flow: AuthFlow, field: AuthField) => ({
    'aria-invalid': hasFieldError(flow, field) || undefined,
    'aria-describedby': hasFieldError(flow, field) ? `${flow}-${field}-error` : undefined,
  });

  return (
    <>
      <Card accent="#00b3ee">
        <FlowAlert feedback={feedback} flow="signin" />
        <form action={signInAction} noValidate className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Campus email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              required
              placeholder="you@campus.edu"
              value={signInEmail}
              onChange={(e) => setSignInEmail(e.target.value)}
              {...fieldA11y('signin', 'email')}
            />
            <FieldError feedback={feedback} flow="signin" field="email" id="signin-email-error" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" required minLength={8} {...fieldA11y('signin', 'password')} />
            <FieldError feedback={feedback} flow="signin" field="password" id="signin-password-error" />
          </div>
          <Button type="submit" className="w-full">
            Sign in
          </Button>
        </form>
      </Card>
      <Card>
        <h2 className="mb-3 font-bold">Create account</h2>
        <FlowAlert feedback={feedback} flow="signup" />
        <form action={signUpAction} noValidate className="space-y-3">
          <Input name="displayName" placeholder="Display name" value={signUpName} onChange={(e) => setSignUpName(e.target.value)} />
          <div className="space-y-1">
            <Input
              name="email"
              type="email"
              required
              placeholder="Email"
              value={signUpEmail}
              onChange={(e) => setSignUpEmail(e.target.value)}
              {...fieldA11y('signup', 'email')}
            />
            <FieldError feedback={feedback} flow="signup" field="email" id="signup-email-error" />
          </div>
          <div className="space-y-1">
            <Input name="password" type="password" required minLength={8} placeholder="Password" {...fieldA11y('signup', 'password')} />
            <FieldError feedback={feedback} flow="signup" field="password" id="signup-password-error" />
          </div>
          <Button type="submit" variant="outline" className="w-full">
            Sign up
          </Button>
        </form>
      </Card>
      <Card id="forgot-password">
        <h2 className="mb-3 font-bold">Forgot password</h2>
        <FlowAlert feedback={feedback} flow="reset" id="reset-alert" />
        <form action={resetPasswordAction} noValidate className="flex gap-2">
          <Input
            name="email"
            type="email"
            required
            placeholder="Email"
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            aria-invalid={hasFieldError('reset', 'email') || undefined}
            aria-describedby={feedback?.flow === 'reset' && feedback.error ? 'reset-alert' : undefined}
          />
          <Button type="submit" variant="ghost">
            Send link
          </Button>
        </form>
        <p className="mt-2 text-xs text-mut">We never reveal whether an email exists.</p>
      </Card>
    </>
  );
}
