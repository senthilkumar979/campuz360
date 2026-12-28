'use client';

import { useEffect, useRef } from 'react';
import { gooeyToast } from 'goey-toast';

export const CampusConnectionToasts = () => {
  const toastId = useRef<string | number | null>(null);

  useEffect(() => {
    const onOffline = () => {
      toastId.current = gooeyToast.connection({ retryIn: 4 });
    };
    const onOnline = () => {
      if (toastId.current == null) return;
      gooeyToast.connection.online(toastId.current);
      toastId.current = null;
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    if (!navigator.onLine) onOffline();
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  return null;
};
