import type { ReactNode } from 'react';
import { buildQueryHref } from '@campuz360/ui';
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_STATUSES,
  type NotificationCategoryFilter,
  type NotificationStatus,
} from '../lib/notifications';
import { BellIcon, CategoryIcon, CheckIcon, InboxIcon, ReadIcon, UnreadIcon } from './NotificationIcons';

interface NotificationFiltersProps {
  pageSize: number;
  status: NotificationStatus;
  category: NotificationCategoryFilter;
  view?: 'table' | 'cards';
}

const STATUS_LABELS = { all: 'All', unread: 'Unread', read: 'Read' } as const;
const CATEGORY_LABELS = {
  all: 'All types',
  workflow: 'Workflow',
  announcements: 'Announcements',
  events: 'Events',
  system: 'Campus',
} as const;

export const NotificationFilters = ({ pageSize, status, category, view }: NotificationFiltersProps) => (
  <div className="mb-5 min-w-0 max-w-full space-y-3">
    <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by read status">
      {NOTIFICATION_STATUSES.map((value) => (
        <FilterChip
          key={value}
          href={buildQueryHref('/connect/notifications', {
            pageSize,
            view: view === 'cards' ? 'cards' : undefined,
            status: value === 'all' ? undefined : value,
            category: category === 'all' ? undefined : category,
          })}
          active={status === value}
          icon={statusIcon(value)}
          label={STATUS_LABELS[value]}
        />
      ))}
    </div>
    <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by notification type">
      {NOTIFICATION_CATEGORIES.map((value) => (
        <FilterChip
          key={value}
          href={buildQueryHref('/connect/notifications', {
            pageSize,
            view: view === 'cards' ? 'cards' : undefined,
            status: status === 'all' ? undefined : status,
            category: value === 'all' ? undefined : value,
          })}
          active={category === value}
          icon={value === 'all' ? <BellIcon /> : <CategoryIcon category={value} />}
          label={CATEGORY_LABELS[value]}
        />
      ))}
    </div>
  </div>
);

const FilterChip = ({
  href,
  active,
  icon,
  label,
}: {
  href: string;
  active: boolean;
  icon: ReactNode;
  label: string;
}) => (
  <a
    href={href}
    className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ${
      active ? 'bg-ink text-white' : 'border border-line bg-card text-ink hover:border-primary/40'
    }`}
    aria-current={active ? 'page' : undefined}
  >
    {icon}
    {label}
  </a>
);

function statusIcon(status: NotificationStatus) {
  if (status === 'unread') return <UnreadIcon className="h-2.5 w-2.5" />;
  if (status === 'read') return <ReadIcon />;
  return <InboxIcon className="h-4 w-4" />;
}
