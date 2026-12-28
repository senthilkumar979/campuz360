'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useCampusSidebarCollapsed } from '@campuz360/ui';
import type { ShellNotification } from '../lib/unread-notifications';
import { ShellFooter } from './ShellFooter';
import { ShellHeader } from './ShellHeader';
import { ShellSidebar } from './ShellSidebar';

export interface ShellLayoutProps {
  children: React.ReactNode;
  email?: string | null;
  permissions: string[];
  unreadCount?: number;
  notifications?: ShellNotification[];
  searchQuery?: string;
}

export function ShellLayout({
  children,
  email,
  permissions,
  unreadCount = 0,
  notifications = [],
  searchQuery,
}: ShellLayoutProps) {
  const pathname = usePathname();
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
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div className="min-h-screen bg-bg">
      <div className="flex min-h-screen">
        <div id="shell-sidebar" className="md:sticky md:top-0 md:h-screen md:self-start">
          <ShellSidebar
            open={open}
            collapsed={collapsed}
            pathname={pathname}
            email={email}
            permissions={permissions}
            inertWhenClosed={!isDesktop && !open}
            onNavigate={() => setOpen(false)}
            onToggleCollapsed={toggleCollapsed}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <ShellHeader
            open={open}
            collapsed={collapsed}
            email={email}
            unreadCount={unreadCount}
            notifications={notifications}
            searchQuery={searchQuery}
            onToggleMenu={() => setOpen((value) => !value)}
            onToggleCollapsed={toggleCollapsed}
          />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-6">{children}</main>
          <ShellFooter email={email} permissions={permissions} />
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
}
