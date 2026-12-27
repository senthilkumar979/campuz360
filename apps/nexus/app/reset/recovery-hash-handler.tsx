'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@campuz360/auth/client';

export function RecoveryHashHandler() {
  const router = useRouter();

  useEffect(() => {
    const hash = window.location.hash;
    if (hash) {
      const params = new URLSearchParams(hash.slice(1));
      const hasError = params.has('error') || params.has('error_code');
      const hasTokens = params.has('access_token') || params.has('refresh_token');

      // Scrub tokens/errors from the address bar immediately without logging them.
      if (hasError || hasTokens) {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
        router.replace('/reset?status=invalid');
      }
    }

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        router.refresh();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  return null;
}
