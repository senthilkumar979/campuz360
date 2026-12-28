import type { ReactNode } from 'react';

interface PageIntroProps {
  kicker: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

export const PageIntro = ({ kicker, title, description, actions }: PageIntroProps) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-dark">{kicker}</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm text-mut">{description}</p>
    </div>
    {actions}
  </div>
);
