'use client';

import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { DialogPanelHeader } from './DialogPanelHeader';

interface FormModalProps {
  label: string;
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
  inline?: boolean;
  icon?: 'plus' | 'none';
}

export const FormModal = ({
  label,
  title = label,
  description,
  children,
  inline = false,
  icon = 'plus',
  className,
}: FormModalProps) => (
  <div className={className ?? (inline ? undefined : 'mb-6')}>
    <Dialog.Root>
      <Dialog.Trigger className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark">
        {icon === 'plus' ? <PlusGlyph /> : null}
        <span>{label}</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/45" />
        <Dialog.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 flex max-h-[min(90vh,44rem)] w-[min(92vw,36rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[28px] border border-line bg-white shadow-2xl',
          )}
        >
          <DialogPanelHeader title={title} description={description} compact />
          <div className="overflow-y-auto px-6 py-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </div>
);

const PlusGlyph = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M10 4.5v11M4.5 10h11" strokeLinecap="round" />
  </svg>
);