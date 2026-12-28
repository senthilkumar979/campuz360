import { cn } from '../lib/cn';

type CampusNavIconName = 'dashboard' | 'handbook' | 'collapse' | 'expand';

interface CampusNavIconProps {
  name: CampusNavIconName;
  className?: string;
}

const paths: Record<CampusNavIconName, string> = {
  dashboard: 'M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z',
  handbook:
    'M7 4h10a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H8a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1Zm1 2v11a1 1 0 0 0 1 1h7V6H8Zm2 2h5v1.5h-5V8Zm0 3h5v1.5h-5V11Z',
  collapse:
    'M14.7 6.3a1 1 0 0 1 0 1.4L10.4 12l4.3 4.3a1 1 0 1 1-1.4 1.4l-5-5a1 1 0 0 1 0-1.4l5-5a1 1 0 0 1 1.4 0Z',
  expand:
    'M9.3 6.3a1 1 0 0 1 1.4 0l5 5a1 1 0 0 1 0 1.4l-5 5a1 1 0 1 1-1.4-1.4L13.6 12 9.3 7.7a1 1 0 0 1 0-1.4Z',
};

export const CampusNavIcon = ({ name, className }: CampusNavIconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('h-4 w-4 fill-current', className)}>
    <path d={paths[name]} />
  </svg>
);
