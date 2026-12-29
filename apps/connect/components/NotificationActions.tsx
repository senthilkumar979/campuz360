import { Button, ConfirmDelete } from '@campuz360/ui';
import { deleteNotificationAction } from '../app/actions';
import { notificationHref, type InboxNotification } from '../lib/notifications';
import { ActionTooltip } from './ActionTooltip';
import { MarkReadButton } from './InboxToastActions';
import { OpenIcon, TrashIcon } from './NotificationIcons';

interface NotificationActionsProps {
  item: InboxNotification;
  compact?: boolean;
}

export const NotificationActions = ({ item, compact = false }: NotificationActionsProps) => {
  const href = notificationHref(item.link);
  const iconButtonClass = compact ? 'h-9 w-9 px-0' : 'gap-1.5';

  const openButton = href ? (
    <Button asChild size="sm" variant="outline" className={iconButtonClass}>
      <a href={href} aria-label={`Open ${item.title}`}>
        <OpenIcon />
        {compact ? null : 'Open'}
      </a>
    </Button>
  ) : null;

  const markReadButton = !item.is_read ? (
    <MarkReadButton id={item.id} title={item.title} iconOnly={compact} />
  ) : null;

  const deleteButton = (
    <ConfirmDelete
      action={deleteNotificationAction}
      fields={{ id: item.id }}
      triggerAriaLabel={`Delete ${item.title}`}
      triggerClassName={iconButtonClass}
      triggerIcon={<TrashIcon />}
      triggerLabel={compact ? '' : 'Delete'}
      title="Delete notification"
      description="This removes the item from your inbox."
      subject={item.title}
      subjectMeta="Inbox notification"
      consequence="The notification leaves your inbox. You will not be able to restore it."
      confirmLabel="Delete notification"
    />
  );

  return (
    <div className={`flex gap-2 ${compact ? 'flex-nowrap justify-start' : 'flex-wrap justify-start sm:justify-end'}`}>
      {openButton ? (compact ? <ActionTooltip label="Open">{openButton}</ActionTooltip> : openButton) : null}
      {markReadButton ? (
        compact ? (
          <ActionTooltip label="Mark read">{markReadButton}</ActionTooltip>
        ) : (
          markReadButton
        )
      ) : null}
      {compact ? <ActionTooltip label="Delete">{deleteButton}</ActionTooltip> : deleteButton}
    </div>
  );
};
