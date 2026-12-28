'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Badge, Button, cn } from '@campuz360/ui';
import { notificationBellLabel } from '../lib/shell-nav';
import { notificationHref, type ShellNotification } from '../lib/unread-notifications';

interface ShellNotificationsProps {
  unreadCount: number;
  notifications: ShellNotification[];
  signedIn: boolean;
}

export const ShellNotifications = ({
  unreadCount,
  notifications,
  signedIn,
}: ShellNotificationsProps) => {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative ml-auto md:ml-0">
      <button
        type="button"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-bg text-ink hover:border-primary"
        aria-label={notificationBellLabel(unreadCount)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">🔔</span>
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 rounded-full bg-danger px-1.5 text-[10px] font-semibold text-white">
            {unreadCount}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Recent notifications"
          className={cn(
            'z-40 overflow-hidden rounded-2xl border border-line bg-card shadow-lg',
            'fixed inset-x-4 top-[7.25rem]',
            'md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-[22rem]',
          )}
        >
          <div className="border-b border-line px-4 py-3">
            <p className="text-sm font-bold text-ink">Notifications</p>
            <p className="text-mut">Latest campus updates</p>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {!signedIn ? (
              <p className="px-4 py-6 text-sm text-mut">Sign in to see your latest notifications.</p>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-6 text-sm text-mut">You are all caught up.</p>
            ) : (
              <ul>
                {notifications.map((item) => (
                  <li key={item.id} className="border-b border-line last:border-b-0">
                    <a
                      href={notificationHref(item.link)}
                      className="block px-4 py-3 text-ink hover:bg-bg"
                      onClick={() => setOpen(false)}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold">{item.title}</span>
                        {!item.is_read ? <Badge tone="accent">Unread</Badge> : null}
                      </span>
                      <span className="mt-1 block text-mut">{item.message}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="border-t border-line p-3">
            <Button asChild className="w-full" size="sm">
              <a href={signedIn ? '/connect/notifications' : '/nexus/login'}>
                {signedIn ? 'Show all' : 'Sign in'}
              </a>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
