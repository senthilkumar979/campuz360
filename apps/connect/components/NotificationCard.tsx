import { Badge, CampusDateStamp } from '@campuz360/ui';
import {
  notificationCategory,
  notificationCategoryLabel,
  notificationHref,
  type InboxNotification,
} from '../lib/notifications';
import { NotificationActions } from './NotificationActions';
import { CategoryIcon, UnreadIcon } from './NotificationIcons';

interface NotificationCardProps {
  item: InboxNotification;
}

export const NotificationCard = ({ item }: NotificationCardProps) => {
  const category = notificationCategory(item.category);
  const href = notificationHref(item.link);

  return (
    <article
      className={`relative overflow-hidden rounded-[28px] border bg-white shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)] ${
        item.is_read ? 'border-line/80' : 'border-primary/30'
      }`}
    >
      <span
        className={`absolute inset-y-0 left-0 w-1.5 ${item.is_read ? 'bg-line' : 'bg-primary'}`}
        aria-hidden="true"
      />
      <div className="flex flex-col gap-4 px-5 py-4 pl-7 sm:flex-row sm:items-start">
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
            item.is_read ? 'bg-bg text-mut' : 'bg-primary/10 text-primary-dark'
          }`}
        >
          <CategoryIcon category={category} className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-mut">
              {notificationCategoryLabel(category)}
            </p>
            {item.is_read ? (
              <Badge>Read</Badge>
            ) : (
              <Badge tone="accent" className="gap-1">
                <UnreadIcon />
                Unread
              </Badge>
            )}
          </div>
          <h2 className={`mt-1.5 text-lg font-extrabold tracking-tight ${item.is_read ? 'text-ink/80' : 'text-ink'}`}>
            {href ? (
              <a href={href} className="hover:text-primary-dark">
                {item.title}
              </a>
            ) : (
              item.title
            )}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-mut">{item.message}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-3">
          <CampusDateStamp value={item.created_at} variant="compact" label={item.is_read ? 'Read' : 'Received'} />
          <NotificationActions item={item} />
        </div>
      </div>
    </article>
  );
};
