'use client';

import { Button, runCampusAction } from '@campuz360/ui';
import { gooeyToast } from 'goey-toast';
import { markAllReadAction, markReadAction, markUnreadAction } from '../app/actions';
import { CheckIcon } from './NotificationIcons';

function undoRead(ids: string[]) {
  const undo = new FormData();
  undo.set('ids', ids.join(','));
  void runCampusAction(
    () => markUnreadAction(undo),
    { title: 'Marked unread again' },
    { title: 'Could not undo' },
  );
}

export const MarkReadButton = ({
  id,
  title,
  iconOnly = false,
}: {
  id: string;
  title: string;
  iconOnly?: boolean;
}) => (
  <form
    onSubmit={(event) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      void (async () => {
        const result = await markReadAction(formData);
        if (!result.ok) {
          gooeyToast.error(result.title, { description: result.description });
          return;
        }
        gooeyToast.info('Marked as read', {
          description: title,
          action: result.undoIds?.length
            ? { label: 'Undo', successLabel: 'Restored', onClick: () => undoRead(result.undoIds ?? []) }
            : undefined,
        });
      })();
    }}
  >
    <input type="hidden" name="id" value={id} />
    <Button
      size="sm"
      variant="outline"
      className={iconOnly ? 'h-9 w-9 px-0' : 'gap-1.5'}
      aria-label={`Mark ${title} read`}
    >
      <CheckIcon />
      {iconOnly ? null : 'Mark read'}
    </Button>
  </form>
);

export const MarkAllReadButton = () => (
  <form
    className="mb-5"
    onSubmit={(event) => {
      event.preventDefault();
      void (async () => {
        const result = await markAllReadAction();
        if (!result.ok) {
          gooeyToast.error(result.title, { description: result.description });
          return;
        }
        gooeyToast.success('Inbox marked read', {
          description: result.description,
          action: result.undoIds?.length
            ? { label: 'Undo', successLabel: 'Restored', onClick: () => undoRead(result.undoIds ?? []) }
            : undefined,
        });
      })();
    }}
  >
    <Button type="submit" variant="outline" className="gap-1.5">
      <CheckIcon />
      Mark all read
    </Button>
  </form>
);
