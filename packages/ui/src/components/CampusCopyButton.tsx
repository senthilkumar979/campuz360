'use client';

import { gooeyToast } from 'goey-toast';
import { Button } from './Button';

interface CampusCopyButtonProps {
  value: string;
  label?: string;
  copiedLabel?: string;
  title?: string;
  description?: string;
}

export const CampusCopyButton = ({
  value,
  label = 'Copy',
  copiedLabel = 'Copied!',
  title = 'Share link ready',
  description = 'The campus link is ready to copy.',
}: CampusCopyButtonProps) => (
  <Button
    type="button"
    size="sm"
    variant="outline"
    onClick={() => {
      const text = value.startsWith('/') ? `${window.location.origin}${value}` : value;
      gooeyToast.info(title, {
        description,
        action: {
          label: 'Copy to Clipboard',
          successLabel: copiedLabel,
          onClick: () => {
            void navigator.clipboard?.writeText(text);
          },
        },
      });
      void navigator.clipboard?.writeText(text);
    }}
  >
    {label}
  </Button>
);
