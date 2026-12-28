'use client';

import Link from 'next/link';
import { MODULES } from '@campuz360/contracts';
import { CampusModuleIcon, Logo, cn } from '@campuz360/ui';
import { isShellNavActive } from '../lib/shell-nav';
import { ShellNavIcon } from './ShellNavIcon';
import { ShellSessionActions } from './ShellSessionActions';
import { ShellSidebarNavLink } from './ShellSidebarNav';

interface ShellSidebarProps {
  open: boolean;
  collapsed: boolean;
  pathname: string;
  email?: string | null;
  permissions: string[];
  inertWhenClosed: boolean;
  onNavigate: () => void;
  onToggleCollapsed: () => void;
}

export const ShellSidebar = ({
  open,
  collapsed,
  pathname,
  email,
  permissions,
  inertWhenClosed,
  onNavigate,
  onToggleCollapsed,
}: ShellSidebarProps) => {
  const links = MODULES.filter((module) => permissions.includes(module.permission));
  const railCollapsed = collapsed && !open;

  return (
    <aside
      data-campus-sidebar=""
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-white/10 bg-ink text-white transition-[width,transform] md:static md:h-screen md:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full',
        railCollapsed ? 'w-[4.75rem]' : 'w-72',
      )}
      inert={inertWhenClosed ? true : undefined}
    >
      <div
        data-campus-sidebar-brand-row=""
        className={cn('flex items-center gap-2 px-3 py-5', railCollapsed && 'justify-center px-2')}
      >
        <Link
          href="/"
          className={cn('flex min-w-0 items-center gap-3', railCollapsed && 'justify-center')}
          data-campus-sidebar-brand=""
          onClick={onNavigate}
          title={railCollapsed ? 'Campuz360' : undefined}
        >
          <Logo size={32} />
          <span className={railCollapsed ? 'sr-only' : undefined} data-campus-sidebar-label="">
            <span className="block text-base font-extrabold tracking-tight text-white">Campuz360</span>
            <span className="block text-[11px] font-medium tracking-wide text-white/55">
              Campus platform
            </span>
          </span>
        </Link>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Platform">
        <div>
          <p
            className={cn(
              'mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40',
              railCollapsed && 'sr-only',
            )}
            data-campus-sidebar-label=""
          >
            Platform
          </p>
          <div className="space-y-1">
            <ShellSidebarNavLink
              href="/"
              label="Dashboard"
              active={isShellNavActive(pathname, '/')}
              collapsed={railCollapsed}
              onNavigate={onNavigate}
              icon={<ShellNavIcon name="dashboard" />}
            />
            <ShellSidebarNavLink
              href="/handbook"
              label="Handbook"
              active={isShellNavActive(pathname, '/handbook')}
              collapsed={railCollapsed}
              onNavigate={onNavigate}
              icon={<ShellNavIcon name="handbook" />}
            />
          </div>
        </div>
        <div>
          <p
            className={cn(
              'mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40',
              railCollapsed && 'sr-only',
            )}
            data-campus-sidebar-label=""
          >
            Modules
          </p>
          <div className="space-y-1">
            {links.map((module) => (
              <ShellSidebarNavLink
                key={module.id}
                href={module.path}
                label={module.name}
                active={isShellNavActive(pathname, module.path)}
                collapsed={railCollapsed}
                onNavigate={onNavigate}
                external
                icon={<CampusModuleIcon name={module.id} />}
              />
            ))}
          </div>
        </div>
      </nav>
      <div className="mt-auto border-t border-white/10 px-3 py-3">
        <button
          type="button"
          className={cn(
            'mb-3 hidden h-10 w-full items-center rounded-xl text-sm font-semibold text-white/80 hover:bg-white/8 hover:text-white md:flex',
            railCollapsed ? 'justify-center' : 'gap-2 px-2.5',
          )}
          data-campus-sidebar-toggle=""
          onClick={onToggleCollapsed}
          aria-expanded={!railCollapsed}
          aria-controls="shell-sidebar"
          aria-label={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <ShellNavIcon name={railCollapsed ? 'expand' : 'collapse'} />
          <span className={railCollapsed ? 'sr-only' : undefined} data-campus-sidebar-label="">
            {railCollapsed ? 'Expand' : 'Collapse'}
          </span>
        </button>
        <div className="md:hidden">
          <ShellSessionActions email={email} compact />
        </div>
      </div>
    </aside>
  );
};
