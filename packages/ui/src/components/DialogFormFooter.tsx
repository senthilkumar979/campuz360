'use client';

import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Button } from './Button';

interface DialogFormFooterProps {
  primary: ReactNode;
  cancelLabel?: string;
  className?: string;
}

export const DialogFormFooter = ({ primary, cancelLabel = 'Cancel', className }: DialogFormFooterProps) => (
  <div
    className={cn(
      '-mx-6 -mb-5 mt-6 flex items-center justify-between gap-3 border-t border-line bg-bg/50 px-6 py-4',
      className,
    )}
  >
    <Dialog.Close asChild>
      <Button type="button" variant="outline">
        {cancelLabel}
      </Button>
    </Dialog.Close>
    <div className="flex flex-wrap items-center justify-end gap-2">{primary}</div>
  </div>
);