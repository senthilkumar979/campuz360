'use client';

import { useEffect, useState } from 'react';

interface AutoDismissBannerProps {
  message: string;
  nonce: string;
  durationMs?: number;
}

export function AutoDismissBanner({
  message,
  nonce,
  durationMs = 3500,
}: AutoDismissBannerProps) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    setIsVisible(true);
    const timer = window.setTimeout(() => setIsVisible(false), durationMs);
    return () => window.clearTimeout(timer);
  }, [nonce, durationMs]);

  if (!isVisible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-4 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm font-semibold text-success"
    >
      {message}
    </div>
  );
}
