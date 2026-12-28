import { Logo } from './Logo';
import { CampusModuleIcon, type CampusModuleId } from './CampusModuleIcon';
import { CampusNavIcon } from './CampusNavIcon';
import { CampusNotifications, type CampusNotificationPreview } from './CampusNotifications';
import { cn } from '../lib/cn';

interface ModuleChromeHeaderProps {
  title: string;
  emoji?: string;
  moduleId?: CampusModuleId;
  color: string;
  homeHref: string;
  platformHref: string;
  nav: { href: string; label: string }[];
  currentPath?: string;
  open: boolean;
  collapsed: boolean;
  homeCurrent: boolean;
  unreadCount: number;
  notifications: CampusNotificationPreview[];
  signedIn: boolean;
  onToggleMenu: () => void;
  onToggleCollapsed: () => void;
  isActive: (href: string) => boolean;
}

const navClass = (active: boolean) =>
  cn(
    'rounded-full px-3 py-1.5 text-sm font-semibold transition',
    active ? 'bg-ink text-white' : 'text-mut hover:bg-bg hover:text-ink',
  );

export const ModuleChromeHeader = ({
  title,
  emoji,
  moduleId,
  color,
  homeHref,
  platformHref,
  nav,
  open,
  collapsed,
  homeCurrent,
  unreadCount,
  notifications,
  signedIn,
  onToggleMenu,
  onToggleCollapsed,
  isActive,
}: ModuleChromeHeaderProps) => (
  <header className="sticky top-0 z-30 border-b border-line/80 bg-white/85 backdrop-blur-md">
    <div className="flex flex-wrap items-center gap-3 px-4 py-3 md:px-6">
      <button
        type="button"
        className="h-10 rounded-full border border-line px-3 text-sm font-semibold md:hidden"
        onClick={onToggleMenu}
        aria-expanded={open}
        aria-controls="campus-sidebar"
        aria-label={open ? 'Close menu' : 'Open menu'}
      >
        {open ? 'Close' : 'Menu'}
      </button>
      <button
        type="button"
        className="hidden h-10 w-10 items-center justify-center rounded-full border border-line text-ink hover:border-primary md:inline-flex"
        onClick={onToggleCollapsed}
        aria-expanded={!collapsed}
        aria-controls="campus-sidebar"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <CampusNavIcon name={collapsed ? 'expand' : 'collapse'} />
      </button>
      <a href={homeHref} className="flex min-w-0 shrink-0 items-center gap-3 text-ink">
        <Logo size={32} />
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-bg text-ink">
          {moduleId ? <CampusModuleIcon name={moduleId} className="h-5 w-5" /> : emoji}
        </span>
        <span className="min-w-0">
          <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-mut">
            Campuz360
          </span>
          <span className="block truncate text-base font-extrabold tracking-tight">{title}</span>
        </span>
      </a>
      <nav className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5">
        <a
          href={platformHref}
          aria-current={homeCurrent ? 'page' : undefined}
          className={navClass(homeCurrent)}
        >
          Home
        </a>
        {nav.map((item) => {
          const active = isActive(item.href);
          return (
            <a
              key={`${item.href}-${item.label}`}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={navClass(active)}
            >
              {item.label}
            </a>
          );
        })}
      </nav>
      <CampusNotifications unreadCount={unreadCount} notifications={notifications} signedIn={signedIn} />
    </div>
    <div className="h-0.5" style={{ background: color }} aria-hidden="true" />
  </header>
);
