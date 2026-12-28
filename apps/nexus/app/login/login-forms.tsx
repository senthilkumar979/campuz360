'use client';

import { useState } from 'react';
import { Card } from '@campuz360/ui';
import type { AuthFeedback } from '../../lib/auth-feedback';
import { SignInForm } from './sign-in-form';
import { SignUpForm } from './sign-up-form';

export type AuthMode = 'signin' | 'signup';

export function LoginForms({
  feedback,
  mode,
  onModeChange,
}: {
  feedback: AuthFeedback | null;
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
}) {
  const [signInEmail, setSignInEmail] = useState('');
  const [signUpName, setSignUpName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');

  return (
    <Card accent="#00b3ee" className="shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)]">
      <div className="mb-5 grid grid-cols-2 rounded-2xl bg-bg p-1" role="tablist" aria-label="Account access">
        <ModeTab isActive={mode === 'signin'} onClick={() => onModeChange('signin')}>
          Sign in
        </ModeTab>
        <ModeTab isActive={mode === 'signup'} onClick={() => onModeChange('signup')}>
          Create account
        </ModeTab>
      </div>
      {mode === 'signin' ? (
        <SignInForm feedback={feedback} email={signInEmail} onEmailChange={setSignInEmail} />
      ) : (
        <SignUpForm
          feedback={feedback}
          displayName={signUpName}
          email={signUpEmail}
          onDisplayNameChange={setSignUpName}
          onEmailChange={setSignUpEmail}
        />
      )}
    </Card>
  );
}

function ModeTab({
  isActive,
  onClick,
  children,
}: {
  isActive: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      onClick={onClick}
      className={
        isActive
          ? 'rounded-xl bg-white px-3 py-2 text-sm font-semibold text-ink shadow-sm'
          : 'rounded-xl px-3 py-2 text-sm font-semibold text-mut hover:text-ink'
      }
    >
      {children}
    </button>
  );
}
