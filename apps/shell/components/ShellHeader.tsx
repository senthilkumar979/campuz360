'use client';

import type { ShellNotification } from '../lib/unread-notifications';
import { ShellNavIcon } from './ShellNavIcon';
import { ShellNotifications } from './ShellNotifications';
import { ShellSearchForm } from './ShellSearchForm';
import { ShellSessionActions } from './ShellSessionActions';

interface ShellHeaderProps {
  open: boolean;
  collapsed: boolean;
  email?: string | null;
  unreadCount: number;
  notifications: ShellNotification[];
  searchQuery?: string;
  onToggleMenu: () => void;
  onToggleCollapsed: () => void;
}

export const ShellHeader = ({
  open,
  collapsed,
  email,
  unreadCount,
  notifications,
  searchQuery,
  onToggleMenu,
  onToggleCollapsed,
}: ShellHeaderProps) => (
  <header className="sticky top-0 z-30 border-b border-line/80 bg-white/85 backdrop-blur-md">
    <div className="flex items-center gap-3 px-4 py-3 md:px-6">
      <button
        type="button"
        className="h-10 rounded-full border border-line px-3 text-sm font-semibold md:hidden"
        onClick={onToggleMenu}
        aria-expanded={open}
        aria-controls="shell-sidebar"
        aria-label={open ? 'Close menu' : 'Open menu'}
      >
        {open ? 'Close' : 'Menu'}
      </button>
      <button
        type="button"
        className="hidden h-10 w-10 items-center justify-center rounded-full border border-line text-ink hover:border-primary md:inline-flex"
        onClick={onToggleCollapsed}
        aria-expanded={!collapsed}
        aria-controls="shell-sidebar"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <ShellNavIcon name={collapsed ? 'expand' : 'collapse'} className="h-4 w-4" />
      </button>
      <ShellSearchForm
        id="shell-search"
        searchQuery={searchQuery}
        className="hidden min-w-0 flex-1 md:flex"
      />
      <ShellNotifications
        unreadCount={unreadCount}
        notifications={notifications}
        signedIn={Boolean(email)}
      />
      <div className="min-w-0">
        <ShellSessionActions email={email} />
      </div>
    </div>
    <ShellSearchForm
      id="shell-search-mobile"
      searchQuery={searchQuery}
      className="border-t border-line px-4 py-2 md:hidden"
    />
  </header>
);
