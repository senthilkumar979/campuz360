import type { ReactNode } from 'react';
import Link from 'next/link';
import { cn } from '@campuz360/ui';

interface ShellSidebarNavLinkProps {
  href: string;
  active: boolean;
  collapsed: boolean;
  label: string;
  onNavigate: () => void;
  icon: ReactNode;
  external?: boolean;
}

export const ShellSidebarNavLink = ({
  href,
  active,
  collapsed,
  label,
  onNavigate,
  icon,
  external = false,
}: ShellSidebarNavLinkProps) => {
  const className = cn(
    'relative flex items-center rounded-xl text-sm font-semibold transition',
    collapsed ? 'justify-center px-0 py-1.5' : 'gap-3 px-2.5 py-1.5',
    active ? 'bg-white/12 text-white' : 'text-white/80 hover:bg-white/8 hover:text-white',
  );
  const linkProps = {
    className,
    title: collapsed ? label : undefined,
    'aria-current': active ? ('page' as const) : undefined,
    'data-campus-sidebar-link': '',
    onClick: onNavigate,
  };

  const content = (
    <>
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
    </>
  );

  if (external) {
    return (
      <a href={href} {...linkProps}>
        {content}
      </a>
    );
  }

  return (
    <Link href={href} {...linkProps}>
      {content}
    </Link>
  );
};
