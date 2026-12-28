'use client';

import { useEffect, useRef } from 'react';
import { fireCampusToast } from '../lib/campus-toast';
import type { CampusToastTone } from '../lib/campus-action';

interface CampusFlashToastsProps {
  message?: string | null;
  tone?: CampusToastTone;
  description?: string;
  clearHref?: string;
}

export const CampusFlashToasts = ({
  message,
  tone = 'success',
  description,
  clearHref,
}: CampusFlashToastsProps) => {
  const fired = useRef(false);

  useEffect(() => {
    if (!message || fired.current) return;
    fired.current = true;
    const flashKey = `campus-flash:${window.location.pathname}:${message}`;
    if (window.sessionStorage.getItem(flashKey)) {
      if (clearHref) window.history.replaceState(window.history.state, '', clearHref);
      return;
    }
    window.sessionStorage.setItem(flashKey, '1');
    fireCampusToast({ title: message, description, tone });
    if (clearHref) window.history.replaceState(window.history.state, '', clearHref);
  }, [clearHref, description, message, tone]);

  return null;
};
