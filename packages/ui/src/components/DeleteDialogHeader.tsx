'use client';

import * as Dialog from '@radix-ui/react-dialog';

interface DeleteDialogHeaderProps {
  title: string;
  description: string;
  kicker?: string;
}

export const DeleteDialogHeader = ({ title, description, kicker = 'Permanent action' }: DeleteDialogHeaderProps) => (
  <div className="relative shrink-0 overflow-hidden border-b border-white/10 bg-[linear-gradient(135deg,#1a0b12_0%,#3f1220_48%,#9f1239_100%)] px-6 py-5">
    <div
      className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-danger/35 blur-2xl"
      aria-hidden="true"
    />
    <div
      className="pointer-events-none absolute -bottom-16 left-8 h-28 w-28 rounded-full bg-white/10 blur-2xl"
      aria-hidden="true"
    />
    <div className="relative mb-3 flex items-center gap-2">
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white">
        <TrashGlyph />
      </span>
      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70">{kicker}</span>
    </div>
    <div className="relative flex items-start justify-between gap-4">
      <div className="min-w-0">
        <Dialog.Title className="text-xl font-extrabold tracking-tight text-white">{title}</Dialog.Title>
        <Dialog.Description className="mt-1 text-sm text-white/75">{description}</Dialog.Description>
      </div>
      <Dialog.Close
        aria-label={`Close ${title}`}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:border-white/40 hover:bg-white/20"
      >
        <CloseIcon />
      </Dialog.Close>
    </div>
  </div>
);

const TrashGlyph = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <path d="M4.5 6.2h11M8 6.2V4.8h4v1.4M6.2 6.2l.6 9.2h6.4l.6-9.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const CloseIcon = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
    <path d="M5 5l10 10M15 5 5 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);
