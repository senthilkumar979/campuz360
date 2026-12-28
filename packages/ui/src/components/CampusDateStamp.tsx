import type { HTMLAttributes } from 'react';
import { cn } from '../lib/cn';
import { getStampParts, type StampParts } from '../lib/campus-date-stamp';

export interface CampusDateStampProps extends HTMLAttributes<HTMLDivElement> {
  value: string | Date | null | undefined;
  mode?: 'date' | 'datetime';
  size?: 'sm' | 'md';
  /** `stamp` is the stacked calendar for detail pages. `compact` is the short chip for cards and tables. */
  variant?: 'stamp' | 'compact';
  label?: string;
}

export const CampusDateStamp = ({
  value,
  mode = 'datetime',
  size = 'md',
  variant = 'stamp',
  label,
  className,
  ...props
}: CampusDateStampProps) => {
  const parts = getStampParts(value, mode);
  if (!parts) return <EmptyStamp variant={variant} size={size} className={className} {...props} />;
  if (variant === 'compact') return <CompactStamp parts={parts} label={label} className={className} {...props} />;
  return <CalendarStamp parts={parts} mode={mode} size={size} label={label} className={className} {...props} />;
};

const EmptyStamp = ({
  variant,
  size,
  className,
  ...props
}: { variant: 'stamp' | 'compact'; size: 'sm' | 'md' } & HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      'border border-dashed border-line/80 bg-bg/60 text-mut',
      variant === 'compact'
        ? 'inline-flex h-8 items-center rounded-full px-3 text-xs'
        : cn('rounded-2xl text-center', size === 'sm' ? 'min-w-[4.5rem] px-2 py-1.5 text-xs' : 'min-w-[5.5rem] px-3 py-2 text-sm'),
      className,
    )}
    {...props}
  >
    —
  </div>
);

const CompactStamp = ({
  parts,
  label,
  className,
  ...props
}: { parts: StampParts; label?: string } & HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('inline-flex items-center gap-2 text-left', className)} aria-label={parts.ariaLabel} {...props}>
    <span className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-white shadow-[0_1px_0_rgba(15,23,42,0.04)]">
      <span className="text-[8px] font-bold uppercase tracking-[0.12em] text-primary-dark">{parts.month}</span>
      <span className="text-sm font-extrabold leading-none text-ink">{parts.day}</span>
    </span>
    {label || parts.showYear || parts.time ? (
      <span className="min-w-0">
        {label ? <span className="block text-[9px] font-semibold uppercase tracking-[0.14em] text-mut">{label}</span> : null}
        {parts.showYear ? <span className="block text-xs font-semibold text-ink">{parts.year}</span> : null}
        {parts.time ? <span className="block text-[11px] text-mut">{parts.time}</span> : null}
      </span>
    ) : null}
  </div>
);

const CalendarStamp = ({
  parts,
  mode,
  size,
  label,
  className,
  ...props
}: { parts: StampParts; mode: 'date' | 'datetime'; size: 'sm' | 'md'; label?: string } & HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      'rounded-2xl border border-line/90 bg-bg/80 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]',
      size === 'sm' ? 'min-w-[4.75rem] px-2.5 py-2' : 'min-w-[5.75rem] px-3 py-2.5',
      className,
    )}
    aria-label={parts.ariaLabel}
    {...props}
  >
    {label ? <span className="block text-[9px] font-semibold uppercase tracking-[0.14em] text-mut">{label}</span> : null}
    <span className={cn('block font-semibold uppercase tracking-[0.12em] text-primary-dark', size === 'sm' ? 'text-[9px]' : 'text-[10px]', label ? 'mt-0.5' : null)}>
      {parts.month}
    </span>
    <span className={cn('block font-extrabold leading-none text-ink', size === 'sm' ? 'text-lg' : 'text-xl')}>{parts.day}</span>
    {parts.showYear ? (
      <span className={cn('mt-0.5 block font-medium text-mut', size === 'sm' ? 'text-[10px]' : 'text-xs')}>{parts.year}</span>
    ) : null}
    {mode === 'datetime' && parts.time ? (
      <span className={cn('mt-1 block border-t border-line/70 pt-1 font-semibold text-ink', size === 'sm' ? 'text-[10px]' : 'text-xs')}>
        {parts.time}
      </span>
    ) : null}
  </div>
);
