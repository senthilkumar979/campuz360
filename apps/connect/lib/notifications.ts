export const NOTIFICATION_STATUSES = ['all', 'unread', 'read'] as const;
export const NOTIFICATION_CATEGORIES = ['all', 'workflow', 'announcements', 'events', 'system'] as const;

export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];
export type NotificationCategoryFilter = (typeof NOTIFICATION_CATEGORIES)[number];
export type NotificationCategory = Exclude<NotificationCategoryFilter, 'all'>;

export interface InboxNotification {
  id: string;
  title: string;
  message: string;
  link: string | null;
  category: string;
  is_read: boolean;
  created_at: string;
}

function firstParam(value?: string | string[]) {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export function parseNotificationStatus(value?: string | string[]): NotificationStatus {
  const raw = firstParam(value).trim();
  return NOTIFICATION_STATUSES.includes(raw as NotificationStatus) ? (raw as NotificationStatus) : 'all';
}

export function parseNotificationCategory(value?: string | string[]): NotificationCategoryFilter {
  const raw = firstParam(value).trim();
  return NOTIFICATION_CATEGORIES.includes(raw as NotificationCategoryFilter)
    ? (raw as NotificationCategoryFilter)
    : 'all';
}

export function notificationCategory(value: string | null | undefined): NotificationCategory {
  return NOTIFICATION_CATEGORIES.includes(value as NotificationCategoryFilter) && value !== 'all'
    ? (value as NotificationCategory)
    : 'system';
}

export function notificationCategoryLabel(category: string | null | undefined) {
  const key = notificationCategory(category);
  if (key === 'workflow') return 'Workflow';
  if (key === 'announcements') return 'Announcement';
  if (key === 'events') return 'Event';
  return 'Campus';
}

export function notificationHref(link: string | null | undefined) {
  if (!link) return null;
  if (link.startsWith('/') && !link.startsWith('//')) return link;
  return null;
}

export function inboxListParams({
  pageSize,
  status,
  category,
  view,
}: {
  pageSize: number;
  status: NotificationStatus;
  category: NotificationCategoryFilter;
  view?: 'table' | 'cards';
}) {
  return {
    pageSize,
    view: view === 'cards' ? 'cards' : undefined,
    status: status === 'all' ? undefined : status,
    category: category === 'all' ? undefined : category,
  };
}
