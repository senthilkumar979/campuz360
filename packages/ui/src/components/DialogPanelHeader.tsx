'use client';

import * as Dialog from '@radix-ui/react-dialog';
interface DialogPanelHeaderProps {
  title: string;
  description?: string;
  compact?: boolean;
}

export const DialogPanelHeader = ({ title, description, compact = false }: DialogPanelHeaderProps) => (
  <div
    className={`relative shrink-0 overflow-hidden border-b border-white/10 bg-[linear-gradient(135deg,#0f172a_0%,#12344a_52%,#0a6f92_100%)] px-6 ${compact ? 'py-4' : 'py-5'}`}
  >
    <div
      className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-primary/30 blur-2xl"
      aria-hidden="true"
    />
    <div
      className="pointer-events-none absolute -bottom-16 left-8 h-28 w-28 rounded-full bg-sky/20 blur-2xl"
      aria-hidden="true"
    />
    <div className="relative mb-3 h-1 w-12 rounded-full bg-primary" />
    <div className="relative flex items-start justify-between gap-4">
      <HeaderCopy title={title} description={description} />
      <Dialog.Close
        aria-label={`Close ${title}`}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:border-primary hover:bg-white/20"
      >
        <CloseIcon />
      </Dialog.Close>
    </div>
  </div>
);

const HeaderCopy = ({ title, description }: { title: string; description?: string }) => (
  <div className="min-w-0">
    <Dialog.Title className="text-xl font-extrabold tracking-tight text-white">{title}</Dialog.Title>
    <Dialog.Description className={description ? 'mt-1 text-sm text-white/70' : 'sr-only'}>
      {description ?? title}
    </Dialog.Description>
  </div>
);

const CloseIcon = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
    <path
      d="M5 5l10 10M15 5 5 15"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);