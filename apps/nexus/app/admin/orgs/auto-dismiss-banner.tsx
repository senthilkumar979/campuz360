'use client';

import { useEffect, useState } from 'react';

interface AutoDismissBannerProps {
  message: string;
  nonce: string;
  tone?: 'success' | 'error';
  durationMs?: number;
}

export function AutoDismissBanner({
  message,
  nonce,
  tone = 'success',
  durationMs = 3500,
}: AutoDismissBannerProps) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    setIsVisible(true);
    const timer = window.setTimeout(() => setIsVisible(false), durationMs);
    return () => window.clearTimeout(timer);
  }, [nonce, durationMs]);

  if (!isVisible) return null;

  const isError = tone === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={
        isError
          ? 'mb-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm font-semibold text-danger'
          : 'mb-4 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm font-semibold text-success'
      }
    >
      {message}
    </div>
  );
}
