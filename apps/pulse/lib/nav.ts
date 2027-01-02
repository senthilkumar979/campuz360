import { MODULES } from '@campuz360/contracts';

export const PULSE_COLOR =
  MODULES.find((module) => module.id === 'pulse')?.color ?? '#0369a1';

export const PULSE_NAV = [
  { href: '/pulse', label: 'Events' },
  { href: '/pulse/calendar', label: 'Calendar' },
];
