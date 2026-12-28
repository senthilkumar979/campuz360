'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useState, type FormEvent, type ReactNode } from 'react';
import type { CampusFormAction } from '../lib/campus-action';
import { withCampusPageLoader } from '../lib/campus-loader-pending';
import { submitCampusConfirm } from '../lib/campus-toast';
import { Button } from './Button';
import { DeleteDialogHeader } from './DeleteDialogHeader';
import { DialogFormFooter } from './DialogFormFooter';
import { DialogPanelHeader } from './DialogPanelHeader';

type ConfirmTone = 'danger' | 'primary';

interface ConfirmActionProps {
  action: CampusFormAction;
  fields: Record<string, string>;
  triggerAriaLabel: string;
  title: string;
  description: string;
  subject: string;
  consequence: string;
  tone?: ConfirmTone;
  subjectMeta?: string;
  triggerLabel?: string;
  confirmLabel?: string;
  headerKicker?: string;
  triggerIcon?: ReactNode;
  triggerClassName?: string;
  fieldSources?: Record<string, string>;
  successTitle?: string;
  successDescription?: string;
  errorTitle?: string;
}

export const ConfirmAction = ({
  action,
  fields,
  triggerAriaLabel,
  title,
  description,
  subject,
  consequence,
  tone = 'primary',
  subjectMeta,
  triggerLabel = 'Confirm',
  confirmLabel = 'Confirm',
  headerKicker,
  triggerIcon,
  triggerClassName,
  fieldSources,
  successTitle,
  successDescription,
  errorTitle = 'Could not complete this action',
}: ConfirmActionProps) => {
  const danger = tone === 'danger';
  const [open, setOpen] = useState(false);

  const syncFields = (form: HTMLFormElement) => {
    if (!fieldSources) return;
    for (const [name, sourceId] of Object.entries(fieldSources)) {
      const source = document.getElementById(sourceId);
      const hidden = form.elements.namedItem(name);
      if (source instanceof HTMLInputElement && hidden instanceof HTMLInputElement) hidden.value = source.value;
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    syncFields(event.currentTarget);
    setOpen(false);
    void withCampusPageLoader(() =>
      submitCampusConfirm(
        event,
        action,
        { title: successTitle ?? `${confirmLabel} complete`, description: successDescription ?? subject },
        { title: errorTitle, description: 'Please try again in a moment.' },
      ),
    );
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button
          type="button"
          size="sm"
          variant={danger ? 'danger' : 'primary'}
          aria-label={triggerAriaLabel}
          className={triggerClassName}
        >
          {triggerIcon}
          {triggerLabel}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/45" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex w-[min(92vw,28rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[28px] border border-line bg-white shadow-2xl">
          {danger ? (
            <DeleteDialogHeader title={title} description={description} kicker={headerKicker} />
          ) : (
            <DialogPanelHeader title={title} description={description} compact />
          )}
          <div className="px-6 py-5">
            <div className={`rounded-2xl border px-4 py-3 ${danger ? 'border-danger/20 bg-[#fde8ee]' : 'border-primary/20 bg-primary/5'}`}>
              {subjectMeta ? (
                <p className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${danger ? 'text-danger' : 'text-primary-dark'}`}>
                  {subjectMeta}
                </p>
              ) : null}
              <p className="mt-1 text-sm font-extrabold text-ink">{subject}</p>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-mut">{consequence}</p>
            <form onSubmit={onSubmit}>
              {Object.entries(fields).map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value} />
              ))}
              <DialogFormFooter
                primary={
                  <Button type="submit" variant={danger ? 'danger' : 'primary'}>
                    {confirmLabel}
                  </Button>
                }
              />
            </form>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
