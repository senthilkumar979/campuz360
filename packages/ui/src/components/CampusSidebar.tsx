'use client';

import { Logo } from './Logo';
import { CampusModuleIcon } from './CampusModuleIcon';
import { CampusNavIcon } from './CampusNavIcon';
import { CampusNavLink } from './CampusNavLink';
import { cn } from '../lib/cn';
import {
  CAMPUS_MODULES,
  campusHref,
  isCampusNavActive,
  type CampusModuleLink,
} from '../lib/campus-nav';

interface CampusSidebarProps {
  open: boolean;
  collapsed: boolean;
  currentPath?: string;
  platformHref: string;
  permissions: string[];
  inertWhenClosed: boolean;
  onNavigate: () => void;
  onToggleCollapsed: () => void;
}

export const CampusSidebar = ({
  open,
  collapsed,
  currentPath,
  platformHref,
  permissions,
  inertWhenClosed,
  onNavigate,
  onToggleCollapsed,
}: CampusSidebarProps) => {
  const modules: CampusModuleLink[] = CAMPUS_MODULES.filter((module) =>
    permissions.includes(module.permission),
  );
  const railCollapsed = collapsed && !open;
  const dashboardHref = campusHref(platformHref, '/');
  const handbookHref = campusHref(platformHref, '/handbook');

  return (
    <aside
      id="campus-sidebar"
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
        <a
          href={dashboardHref}
          className={cn('flex min-w-0 items-center gap-3 text-white', railCollapsed && 'justify-center')}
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
        </a>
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
            <CampusNavLink
              href={dashboardHref}
              label="Dashboard"
              active={isCampusNavActive(currentPath, '/')}
              collapsed={railCollapsed}
              onNavigate={onNavigate}
              icon={<CampusNavIcon name="dashboard" />}
            />
            <CampusNavLink
              href={handbookHref}
              label="Handbook"
              active={isCampusNavActive(currentPath, '/handbook')}
              collapsed={railCollapsed}
              onNavigate={onNavigate}
              icon={<CampusNavIcon name="handbook" />}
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
            {modules.map((module) => (
              <CampusNavLink
                key={module.path}
                href={campusHref(platformHref, module.path)}
                label={module.name}
                active={isCampusNavActive(currentPath, module.path)}
                collapsed={railCollapsed}
                onNavigate={onNavigate}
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
            'mb-1 hidden h-10 w-full items-center rounded-xl text-sm font-semibold text-white/80 hover:bg-white/8 hover:text-white md:flex',
            railCollapsed ? 'justify-center' : 'gap-2 px-2.5',
          )}
          data-campus-sidebar-toggle=""
          onClick={onToggleCollapsed}
          aria-expanded={!railCollapsed}
          aria-controls="campus-sidebar"
          aria-label={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <CampusNavIcon name={railCollapsed ? 'expand' : 'collapse'} />
          <span className={railCollapsed ? 'sr-only' : undefined} data-campus-sidebar-label="">
            {railCollapsed ? 'Expand' : 'Collapse'}
          </span>
        </button>
      </div>
    </aside>
  );
};
