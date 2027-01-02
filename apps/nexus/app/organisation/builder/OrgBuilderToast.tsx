'use client';

import { useEffect, useRef } from 'react';
import { fireCampusToast, type CampusToastTone } from '@campuz360/ui';

interface OrgBuilderToastProps {
  message: string | null;
  tone: CampusToastTone;
  clearHref: string;
  flashId: string | null;
}

/** Fires each Server Action redirect toast once across revalidations and refreshes. */
export function OrgBuilderToast({ message, tone, clearHref, flashId }: OrgBuilderToastProps) {
  const firedIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!message || !flashId || firedIds.current.has(flashId)) return;
    const storageKey = `org-builder-flash:${flashId}`;
    if (window.sessionStorage.getItem(storageKey)) {
      firedIds.current.add(flashId);
      window.history.replaceState(window.history.state, '', clearHref);
      return;
    }
    firedIds.current.add(flashId);
    window.sessionStorage.setItem(storageKey, '1');
    fireCampusToast({ title: message, tone });
    window.history.replaceState(window.history.state, '', clearHref);
  }, [clearHref, flashId, message, tone]);

  return null;
}
