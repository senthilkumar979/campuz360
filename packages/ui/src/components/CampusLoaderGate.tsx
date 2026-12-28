'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CampusLoader } from './CampusLoader';
import {
  campusLoaderKindForClick,
  campusLoaderKindForHref,
  hrefFromGetForm,
  sameCampusUrl,
  toNextAppHref,
  type CampusLoaderKind,
} from '../lib/campus-loader-nav';
import {
  CAMPUS_PAGE_LOADER_EVENT,
  type CampusPageLoaderDetail,
} from '../lib/campus-loader-pending';

const NAV_GIVE_UP_MS = 8000;

interface GateView {
  visible: boolean;
  kind: CampusLoaderKind;
}

const CampusLoaderGateInner = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [view, setView] = useState<GateView>({ visible: true, kind: 'route' });
  const targetHref = useRef<string | null>(null);
  const pendingCount = useRef(0);
  const giveUpTimer = useRef(0);

  const hideIfIdle = () => {
    if (pendingCount.current > 0 || targetHref.current) return;
    setView((current) => ({ ...current, visible: false }));
  };

  const armGiveUp = () => {
    window.clearTimeout(giveUpTimer.current);
    giveUpTimer.current = window.setTimeout(() => {
      targetHref.current = null;
      hideIfIdle();
    }, NAV_GIVE_UP_MS);
  };

  const startNav = (kind: CampusLoaderKind, href: string) => {
    targetHref.current = href;
    setView({ visible: true, kind });
    armGiveUp();
  };

  useEffect(() => {
    hideIfIdle();
  }, []);

  useEffect(() => {
    if (!targetHref.current) return;
    if (!sameCampusUrl(window.location.href, targetHref.current)) return;
    targetHref.current = null;
    window.clearTimeout(giveUpTimer.current);
    hideIfIdle();
  }, [pathname, searchParams]);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      targetHref.current = null;
      pendingCount.current = 0;
      setView({ visible: false, kind: 'route' });
    };

    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest('a');
      if (!anchor) return;
      const kind = campusLoaderKindForClick(event, anchor, window.location);
      if (!kind) {
        if (anchor.origin === window.location.origin && sameCampusUrl(anchor.href, window.location.href)) {
          event.preventDefault();
        }
        return;
      }
      startNav(kind, anchor.href);
      if (kind !== 'page') return;
      event.preventDefault();
      router.push(toNextAppHref(anchor.href, window.location.pathname, pathname));
    };

    const onSubmit = (event: SubmitEvent) => {
      if (event.defaultPrevented) return;
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      if ((form.getAttribute('method') ?? 'get').toLowerCase() !== 'get') return;
      const href = hrefFromGetForm(form, window.location.href);
      const kind = campusLoaderKindForHref(window.location, href);
      if (!kind) {
        event.preventDefault();
        return;
      }
      startNav(kind, href);
      if (kind !== 'page') return;
      event.preventDefault();
      router.push(toNextAppHref(href, window.location.pathname, pathname));
    };

    const onPending = (event: Event) => {
      const detail = (event as CustomEvent<CampusPageLoaderDetail>).detail;
      if (!detail) return;
      pendingCount.current = Math.max(0, pendingCount.current + (detail.pending ? 1 : -1));
      if (detail.pending) {
        setView({ visible: true, kind: 'page' });
        return;
      }
      hideIfIdle();
    };

    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('click', onClick, true);
    document.addEventListener('submit', onSubmit);
    window.addEventListener(CAMPUS_PAGE_LOADER_EVENT, onPending);

    return () => {
      window.clearTimeout(giveUpTimer.current);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('submit', onSubmit);
      window.removeEventListener(CAMPUS_PAGE_LOADER_EVENT, onPending);
    };
  }, [pathname, router]);

  useEffect(() => {
    if (!view.visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [view.visible]);

  if (!view.visible) return null;

  return (
    <div data-campus-loader-gate="">
      <CampusLoader overlay dim={view.kind === 'page'} />
    </div>
  );
};

export const CampusLoaderGate = () => (
  <>
    <noscript>
      <style>{`[data-campus-loader-gate]{display:none!important}`}</style>
    </noscript>
    <Suspense
      fallback={
        <div data-campus-loader-gate="">
          <CampusLoader overlay />
        </div>
      }
    >
      <CampusLoaderGateInner />
    </Suspense>
  </>
);
