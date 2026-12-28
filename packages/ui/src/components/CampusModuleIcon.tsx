import { cn } from '../lib/cn';

export const CAMPUS_MODULE_IDS = ['nexus', 'flow', 'connect', 'sphere', 'residence', 'pulse'] as const;

export type CampusModuleId = (typeof CAMPUS_MODULE_IDS)[number];

export type CampusModuleIconName = CampusModuleId | 'inbox';

interface CampusModuleIconProps {
  name: CampusModuleIconName;
  className?: string;
}

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const CampusModuleIcon = ({ name, className }: CampusModuleIconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('h-4 w-4', className)} {...stroke}>
    {name === 'nexus' ? <path d="M12 3.4 19.2 6.2v5.4c0 4.4-3 7.5-7.2 8.8-4.2-1.3-7.2-4.4-7.2-8.8V6.2L12 3.4Z" /> : null}
    {name === 'flow' ? (
      <>
        <path d="M4.6 12a7.4 7.4 0 0 1 12.6-5.3" />
        <path d="M17.4 4.4v4.1h-4.1" />
        <path d="M19.4 12a7.4 7.4 0 0 1-12.6 5.3" />
        <path d="M6.6 19.6v-4.1h4.1" />
      </>
    ) : null}
    {name === 'connect' ? (
      <>
        <path d="M4.6 10.1v3.8h2.5L13.4 18V6L7.1 10.1H4.6Z" />
        <path d="M16.4 8.6a4.2 4.2 0 0 1 0 6.8" />
      </>
    ) : null}
    {name === 'sphere' ? (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M4 12h16" />
        <path d="M12 4c2.5 2.4 3.8 5.1 3.8 8s-1.3 5.6-3.8 8c-2.5-2.4-3.8-5.1-3.8-8s1.3-5.6 3.8-8Z" />
      </>
    ) : null}
    {name === 'residence' ? (
      <>
        <path d="M5 20V6.2A1.2 1.2 0 0 1 6.2 5h11.6A1.2 1.2 0 0 1 19 6.2V20" />
        <path d="M9.2 20v-5.2h5.6V20" />
        <path d="M8.2 8.4h2.2M13.6 8.4h2.2M8.2 11.6h2.2M13.6 11.6h2.2" />
      </>
    ) : null}
    {name === 'pulse' ? (
      <>
        <rect x="4" y="5.2" width="16" height="14.4" rx="2" />
        <path d="M4 9.6h16M8 3.6v3.2M16 3.6v3.2" />
      </>
    ) : null}
    {name === 'inbox' ? (
      <>
        <path d="M12 4.2a4.8 4.8 0 0 1 4.8 4.8v2.3c0 .9.3 1.7.9 2.4l.8.9H5.5l.8-.9c.6-.7.9-1.5.9-2.4V9A4.8 4.8 0 0 1 12 4.2Z" />
        <path d="M10.1 18.4a1.9 1.9 0 0 0 3.8 0" />
      </>
    ) : null}
  </svg>
);
