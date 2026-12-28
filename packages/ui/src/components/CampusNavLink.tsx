import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

interface CampusNavLinkProps {
  href: string;
  label: string;
  active: boolean;
  collapsed: boolean;
  icon: ReactNode;
  onNavigate: () => void;
}

export const CampusNavLink = ({
  href,
  label,
  active,
  collapsed,
  icon,
  onNavigate,
}: CampusNavLinkProps) => (
  <a
    className={cn(
      'relative flex items-center rounded-xl text-sm font-semibold transition',
      collapsed ? 'justify-center px-0 py-1.5' : 'gap-3 px-2.5 py-1.5',
      active ? 'bg-white/12 text-white' : 'text-white/80 hover:bg-white/8 hover:text-white',
    )}
    href={href}
    title={collapsed ? label : undefined}
    aria-current={active ? 'page' : undefined}
    data-campus-sidebar-link=""
    onClick={onNavigate}
  >
    {active ? (
      <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-primary" aria-hidden="true" />
    ) : null}
    <span
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-base',
        active ? 'bg-primary/25 text-white' : 'bg-white/8 text-white/90',
      )}
    >
      {icon}
    </span>
    <span className={collapsed ? 'sr-only' : 'truncate'} data-campus-sidebar-label="">
      {label}
    </span>
  </a>
);
