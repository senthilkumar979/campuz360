import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import type { ListView } from '../lib/list-query';
import { ViewToggle } from './ViewToggle';

interface ListViewBarProps {
  pathname: string;
  view: ListView;
  params?: Record<string, string | number | undefined>;
  label?: string;
  actions?: ReactNode;
  leading?: ReactNode;
  className?: string;
}

export const ListViewBar = ({
  pathname,
  view,
  params = {},
  label = 'List view',
  actions,
  leading,
  className,
}: ListViewBarProps) => (
  <div className={cn('mb-4 flex flex-wrap items-center justify-between gap-3', className)}>
    {leading ? <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{leading}</div> : <span className="flex-1" />}
    <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
      {actions}
      <ViewToggle pathname={pathname} view={view} params={params} label={label} />
    </div>
  </div>
);