import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

interface ItemCardProps {
  eyebrow?: string;
  title: ReactNode;
  meta?: ReactNode;
  badge?: ReactNode;
  /** Right column — dates, metrics, or extra badges */
  aside?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
  accent?: string;
}

export const ItemCard = ({
  eyebrow,
  title,
  meta,
  badge,
  aside,
  children,
  actions,
  className,
  accent = '#00b3ee',
}: ItemCardProps) => (
  <article
    className={cn(
      'group relative overflow-hidden rounded-[28px] border border-line/90 bg-white shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)] transition duration-200 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-[0_22px_48px_-26px_rgba(0,149,199,0.4)]',
      className,
    )}
  >
    <span
      className="pointer-events-none absolute inset-y-0 left-0 w-1.5 opacity-90"
      style={{ background: accent }}
      aria-hidden="true"
    />
    <div
      className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full opacity-[0.12] blur-2xl transition group-hover:opacity-20"
      style={{ background: accent }}
      aria-hidden="true"
    />
    <ItemCardHeader eyebrow={eyebrow} title={title} meta={meta} badge={badge} aside={aside} />
    {children ? <div className="border-t border-line/70 bg-bg/40 px-5 py-3 pl-7 text-sm text-ink">{children}</div> : null}
    {actions ? (
      <footer className="flex flex-wrap items-center gap-2 border-t border-line/70 bg-bg/30 px-5 py-3.5 pl-7">
        {actions}
      </footer>
    ) : null}
  </article>
);

const ItemCardHeader = ({
  eyebrow,
  title,
  meta,
  badge,
  aside,
}: {
  eyebrow?: string;
  title: ReactNode;
  meta?: ReactNode;
  badge?: ReactNode;
  aside?: ReactNode;
}) => (
  <header className="relative px-5 py-4 pl-7">
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 flex-1">
        {eyebrow ? (
          <p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-mut">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
            {eyebrow}
          </p>
        ) : null}
        <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-ink">{title}</h2>
        {meta ? <div className="mt-1.5 text-sm leading-relaxed text-mut">{meta}</div> : null}
      </div>
      {aside || badge ? (
        <div className="flex shrink-0 flex-col items-end gap-2">
          {aside}
          {badge ? <div className="flex flex-wrap items-center justify-end gap-2">{badge}</div> : null}
        </div>
      ) : null}
    </div>
  </header>
);