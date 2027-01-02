import { Badge, CampusDateStamp, DataTable, type DataTableColumn } from '@campuz360/ui';
import {
  notificationCategory,
  notificationCategoryLabel,
  notificationHref,
  type InboxNotification,
} from '../lib/notifications';
import { NotificationActions } from './NotificationActions';
import { NotificationCard } from './NotificationCard';
import { CategoryIcon, UnreadIcon } from './NotificationIcons';

interface NotificationTableProps {
  items: InboxNotification[];
}

const COLUMNS: DataTableColumn[] = [
  { id: 'notice', header: 'Notice' },
  { id: 'type', header: 'Type' },
  { id: 'status', header: 'Status' },
  { id: 'when', header: 'When' },
  { id: 'actions', header: 'Actions' },
];

export const NotificationTable = ({ items }: NotificationTableProps) => (
  <>
    <div className="space-y-3 md:hidden">
      {items.map((item) => (
        <NotificationCard key={item.id} item={item} />
      ))}
    </div>
    <div className="hidden md:block">
      <DataTable
        caption="Notifications"
        columns={COLUMNS}
        rows={items.map((item) => {
          const category = notificationCategory(item.category);
          const href = notificationHref(item.link);
          return {
            id: item.id,
            cells: {
              notice: (
                <div className="flex min-w-56 max-w-md items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      item.is_read ? 'bg-bg text-mut' : 'bg-primary/10 text-primary-dark'
                    }`}
                  >
                    <CategoryIcon category={category} />
                  </span>
                  <div className="min-w-0">
                    <p className={`font-semibold ${item.is_read ? 'text-ink/80' : 'text-ink'}`}>
                      {href ? (
                        <a href={href} className="hover:text-primary-dark">
                          {item.title}
                        </a>
                      ) : (
                        item.title
                      )}
                    </p>
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-mut">{item.message}</p>
                  </div>
                </div>
              ),
              type: (
                <Badge>
                  {notificationCategoryLabel(category)}
                </Badge>
              ),
              status: item.is_read ? (
                <Badge>Read</Badge>
              ) : (
                <Badge tone="accent" className="gap-1">
                  <UnreadIcon />
                  Unread
                </Badge>
              ),
              when: <CampusDateStamp value={item.created_at} variant="compact" />,
              actions: <NotificationActions item={item} compact />,
            },
          };
        })}
      />
    </div>
  </>
);
