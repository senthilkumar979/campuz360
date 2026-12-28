import * as React from 'react';
import { cn } from '../lib/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  accent?: string;
  variant?: 'default' | 'elevated';
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, accent, variant = 'default', style, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'relative overflow-hidden rounded-[28px] border border-line/90 bg-card p-5',
        variant === 'elevated'
          ? 'shadow-[0_16px_40px_-28px_rgba(15,23,42,0.55)] transition hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_22px_48px_-26px_rgba(0,149,199,0.35)]'
          : 'shadow-sm',
        className,
      )}
      style={style}
      {...props}
    >
      {accent ? (
        <>
          <span className="absolute inset-y-0 left-0 w-1 rounded-full opacity-80" style={{ background: accent }} aria-hidden="true" />
          <span
            className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-10 blur-2xl"
            style={{ background: accent }}
            aria-hidden="true"
          />
        </>
      ) : null}
      <div className={accent ? 'relative pl-2' : 'relative'}>{children}</div>
    </div>
  ),
);
Card.displayName = 'Card';