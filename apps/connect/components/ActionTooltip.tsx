import type { ReactNode } from 'react';

interface ActionTooltipProps {
  label: string;
  children: ReactNode;
}

export const ActionTooltip = ({ label, children }: ActionTooltipProps) => (
  <span className="group/tip relative inline-flex">
    {children}
    <span
      role="tooltip"
      aria-hidden="true"
      className="pointer-events-none absolute right-full top-1/2 z-20 mr-1.5 -translate-y-1/2 whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-[11px] font-semibold text-white opacity-0 shadow-sm transition-opacity group-hover/tip:opacity-100 group-focus-within/tip:opacity-100"
    >
      {label}
    </span>
  </span>
);
