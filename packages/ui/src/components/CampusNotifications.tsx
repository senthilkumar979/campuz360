'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Badge } from './Badge';
import { Button } from './Button';
import { cn } from '../lib/cn';

export interface CampusNotificationPreview {
  id: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

interface CampusNotificationsProps {
  unreadCount?: number;
  notifications?: CampusNotificationPreview[];
  signedIn?: boolean;
}

function notificationHref(link: string | null) {
  if (!link) return '/connect/notifications';
  return link.startsWith('/') ? link : '/connect/notifications';
}

function notificationBellLabel(unreadCount: number) {
  if (unreadCount <= 0) return 'Notifications';
  if (unreadCount === 1) return 'Notifications, 1 unread';
  return `Notifications, ${unreadCount} unread`;
}

export const CampusNotifications = ({
  unreadCount = 0,
  notifications = [],
  signedIn = false,
}: CampusNotificationsProps) => {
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
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-bg text-ink hover:border-primary"
        aria-label={notificationBellLabel(unreadCount)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        <BellIcon />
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
            'fixed inset-x-4 top-[4.75rem]',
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

const BellIcon = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M10 3.2a4.3 4.3 0 0 1 4.3 4.3v2.1c0 .8.3 1.6.8 2.2l.7.8H4.2l.7-.8c.5-.6.8-1.4.8-2.2V7.5A4.3 4.3 0 0 1 10 3.2Z" />
    <path d="M8.2 15.2a1.8 1.8 0 0 0 3.6 0" strokeLinecap="round" />
  </svg>
);
