const CAMPUS_TIME_ZONE = 'Asia/Kolkata';
const CAMPUS_ZONE_OFFSET = '+05:30';
const CAMPUS_ZONE_LABEL = 'IST';

const DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: CAMPUS_TIME_ZONE });
const DATE_TIME = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: CAMPUS_TIME_ZONE,
});
const TIME = new Intl.DateTimeFormat('en-US', { timeStyle: 'short', timeZone: CAMPUS_TIME_ZONE });
const MONTH_YEAR = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: CAMPUS_TIME_ZONE,
});
const ZONE_PARTS = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAMPUS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function parseCampusInstant(value: string | Date | null | undefined): Date | null {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parts = value.split('-').map(Number);
    const year = parts[0] ?? 0;
    const month = parts[1] ?? 1;
    const day = parts[2] ?? 1;
    return new Date(`${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T00:00:00${CAMPUS_ZONE_OFFSET}`);
  }
  const local = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?$/);
  if (local) return new Date(`${local[1]}T${local[2]}:${local[3] ?? '00'}${CAMPUS_ZONE_OFFSET}`);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatCampusDate(value: string | Date | null | undefined, fallback = '—') {
  const date = parseCampusInstant(value);
  if (!date) return typeof value === 'string' && value.trim() ? value : fallback;
  return DATE.format(date);
}

export function formatCampusDateTime(value: string | Date | null | undefined, fallback = '—') {
  const date = parseCampusInstant(value);
  if (!date) return typeof value === 'string' && value.trim() ? value : fallback;
  return `${DATE_TIME.format(date)} ${CAMPUS_ZONE_LABEL}`;
}

export function formatCampusTime(value: string | Date | null | undefined, fallback = '—') {
  const date = parseCampusInstant(value);
  if (!date) return fallback;
  return `${TIME.format(date)} ${CAMPUS_ZONE_LABEL}`;
}

export function formatCampusMonthYear(date: Date) {
  return MONTH_YEAR.format(date);
}

export function formatCampusWeekHeading(date: Date) {
  return `Week of ${formatCampusDate(date)}`;
}

export function formatCampusDateRange(from: string, to: string) {
  return `${formatCampusDate(from)} → ${formatCampusDate(to)}`;
}

export function campusDateKey(value: string | Date | null | undefined = new Date()) {
  const parts = campusZoneParts(value);
  if (!parts) return '';
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function toCampusZoneIso(value: string | Date | null | undefined) {
  const parts = campusZoneParts(value);
  if (!parts) return null;
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${CAMPUS_ZONE_OFFSET}`;
}

export function campusNowIso() {
  return toCampusZoneIso(new Date()) ?? new Date().toISOString();
}

export function campusDateTimeLocalToZoneIso(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const local = trimmed.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?$/);
  if (local) return `${local[1]}T${local[2]}:${local[3] ?? '00'}${CAMPUS_ZONE_OFFSET}`;
  return toCampusZoneIso(trimmed);
}

function campusZoneParts(value: string | Date | null | undefined) {
  const date = parseCampusInstant(value);
  if (!date) return null;
  const bag = Object.fromEntries(ZONE_PARTS.formatToParts(date).map((part) => [part.type, part.value]));
  const hour = bag.hour === '24' ? '00' : (bag.hour ?? '00').padStart(2, '0');
  return {
    year: bag.year ?? '',
    month: bag.month ?? '',
    day: bag.day ?? '',
    hour,
    minute: (bag.minute ?? '00').padStart(2, '0'),
    second: (bag.second ?? '00').padStart(2, '0'),
  };
}
