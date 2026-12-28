'use client';

import type { ReactNode } from 'react';
import type { CampusFormAction } from '../lib/campus-action';
import { ConfirmAction } from './ConfirmAction';

interface ConfirmDeleteProps {
  action: CampusFormAction;
  fields: Record<string, string>;
  triggerAriaLabel: string;
  title: string;
  description: string;
  subject: string;
  consequence: string;
  subjectMeta?: string;
  triggerLabel?: string;
  confirmLabel?: string;
  headerKicker?: string;
  triggerIcon?: ReactNode;
  triggerClassName?: string;
}

export const ConfirmDelete = ({
  triggerLabel = 'Delete',
  confirmLabel = 'Delete',
  ...props
}: ConfirmDeleteProps) => (
  <ConfirmAction tone="danger" triggerLabel={triggerLabel} confirmLabel={confirmLabel} {...props} />
);
