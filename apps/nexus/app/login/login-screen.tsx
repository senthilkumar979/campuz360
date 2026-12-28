'use client';

import { useState } from 'react';
import { AuthFooterLinks } from '../../components/auth/auth-footer-links';
import { AuthShell } from '../../components/auth/auth-shell';
import type { AuthFeedback } from '../../lib/auth-feedback';
import { ForgotPasswordHashRedirect } from './forgot-password-hash-redirect';
import { LoginForms, type AuthMode } from './login-forms';

export function LoginScreen({ feedback }: { feedback: AuthFeedback | null }) {
  const [mode, setMode] = useState<AuthMode>(feedback?.flow === 'signup' ? 'signup' : 'signin');
  const isSignup = mode === 'signup';

  return (
    <AuthShell
      kicker="Nexus"
      title={isSignup ? 'Create account' : 'Sign in'}
      description={
        isSignup
          ? 'Join Campuz360 with your campus email. New accounts start with standard user access.'
          : 'Use your campus email to open Nexus and the services assigned to your role.'
      }
      footer={<AuthFooterLinks />}
    >
      <ForgotPasswordHashRedirect />
      <LoginForms feedback={feedback} mode={mode} onModeChange={setMode} />
    </AuthShell>
  );
}
