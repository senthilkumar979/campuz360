'use client';

import { useEffect, useState } from 'react';
import { CampusFooter } from './CampusFooter';
import { CampusSidebar } from './CampusSidebar';
import { ModuleChromeHeader } from './ModuleChromeHeader';
import { cn } from '../lib/cn';
import { useCampusSidebarCollapsed } from '../lib/useCampusSidebarCollapsed';
import type { CampusModuleId } from './CampusModuleIcon';
import type { CampusNotificationPreview } from './CampusNotifications';

export interface ModuleChromeProps {
  title: string;
  emoji?: string;
  moduleId?: CampusModuleId;
  color: string;
  homeHref?: string;
  platformHref?: string;
  nav?: { href: string; label: string }[];
  currentPath?: string;
  permissions?: string[];
  email?: string | null;
  unreadCount?: number;
  notifications?: CampusNotificationPreview[];
  signedIn?: boolean;
  children: React.ReactNode;
  className?: string;
}

function defaultPlatformHref() {
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  return origin && origin.length > 0 ? origin : '/';
}

function pathOnly(href: string) {
  try {
    return new URL(href, 'http://campuz.local').pathname;
  } catch {
    return href;
  }
}

function isCurrentHref(currentPath: string | undefined, href: string, candidates: string[]) {
  if (!currentPath) return false;
  const current = pathOnly(currentPath);
  const target = pathOnly(href);
  if (current === target) return true;
  const matches = candidates
    .map(pathOnly)
    .filter((candidate) => current === candidate || current.startsWith(`${candidate}/`))
    .sort((a, b) => b.length - a.length);
  return matches[0] === target;
}

export const ModuleChrome = ({
  title,
  emoji,
  moduleId,
  color,
  homeHref = '/',
  platformHref = defaultPlatformHref(),
  nav = [],
  currentPath,
  permissions = [],
  email = null,
  unreadCount = 0,
  notifications = [],
  signedIn,
  children,
  className,
}: ModuleChromeProps) => {
  const candidates = [platformHref, homeHref, ...nav.map((item) => item.href)];
  const homeCurrent = isCurrentHref(currentPath, platformHref, candidates);
  const [open, setOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const { collapsed, toggleCollapsed } = useCampusSidebarCollapsed();

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const sync = () => {
      setIsDesktop(media.matches);
      if (media.matches) setOpen(false);
    };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [currentPath]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div className={cn('min-h-screen bg-bg', className)}>
      <div className="flex min-h-screen">
        <div className="md:sticky md:top-0 md:h-screen md:self-start">
          <CampusSidebar
            open={open}
            collapsed={collapsed}
            currentPath={currentPath}
            platformHref={platformHref}
            permissions={permissions}
            inertWhenClosed={!isDesktop && !open}
            onNavigate={() => setOpen(false)}
            onToggleCollapsed={toggleCollapsed}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <ModuleChromeHeader
            title={title}
            emoji={emoji}
            moduleId={moduleId}
            color={color}
            homeHref={homeHref}
            platformHref={platformHref}
            nav={nav}
            currentPath={currentPath}
            open={open}
            collapsed={collapsed}
            homeCurrent={homeCurrent}
            unreadCount={unreadCount}
            notifications={notifications}
            signedIn={signedIn ?? (Boolean(email) || permissions.length > 0)}
            onToggleMenu={() => setOpen((value) => !value)}
            onToggleCollapsed={toggleCollapsed}
            isActive={(href) => isCurrentHref(currentPath, href, candidates)}
          />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6">{children}</main>
          <CampusFooter
            platformHref={platformHref}
            permissions={permissions}
            email={email}
            signedIn={Boolean(email) || permissions.length > 0}
          />
        </div>
      </div>
      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
};
