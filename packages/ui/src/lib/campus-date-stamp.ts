import { formatCampusTime, parseCampusInstant } from './format-date';

const TZ = 'Asia/Kolkata';

export interface StampParts {
  month: string;
  day: string;
  year: string;
  showYear: boolean;
  time?: string;
  ariaLabel: string;
}

export function getStampParts(
  value: string | Date | null | undefined,
  mode: 'date' | 'datetime',
): StampParts | null {
  const date = parseCampusInstant(value);
  if (!date) return null;
  const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: TZ }).format(date).toUpperCase();
  const day = new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: TZ }).format(date);
  const year = new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: TZ }).format(date);
  const currentYear = new Intl.DateTimeFormat('en-US', { year: 'numeric', timeZone: TZ }).format(new Date());
  const time = mode === 'datetime' ? formatCampusTime(value) : undefined;
  const aria = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'full',
    timeStyle: mode === 'datetime' ? 'short' : undefined,
    timeZone: TZ,
  }).format(date);
  return { month, day, year, showYear: year !== currentYear, time, ariaLabel: `${aria} IST` };
}
