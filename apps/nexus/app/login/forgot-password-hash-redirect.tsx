'use client';

import { useEffect } from 'react';

export function ForgotPasswordHashRedirect() {
  useEffect(() => {
    if (window.location.hash === '#forgot-password') {
      window.location.replace('/nexus/forgot-password');
    }
  }, []);

  return null;
}
