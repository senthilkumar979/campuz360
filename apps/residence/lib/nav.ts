import { MODULES } from '@campuz360/contracts';

export const RESIDENCE_ACCENT = MODULES.find((module) => module.id === 'residence')!.color;

export const RESIDENCE_NAV = [
  { href: '/residence', label: 'Housing' },
  { href: '/residence/change-requests', label: 'Room changes' },
  { href: '/residence/maintenance', label: 'Maintenance' },
];
