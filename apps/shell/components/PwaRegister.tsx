'use client';

import { useEffect } from 'react';

/** Register the root-scope Shell service worker when supported by the browser. */
export function PwaRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .catch(() => {});
  }, []);

  return null;
}
