import type { BadgeProps } from '@campuz360/ui';
import { parseCampusInstant } from '@campuz360/ui';

export type EventStatus = 'upcoming' | 'live' | 'ended' | 'full';

export function eventExcerpt(plain: string, max = 140) {
  const trimmed = plain.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max).trimEnd()}…`;
}

export function eventSeatsLeft(registered: number, capacity: number) {
  return Math.max(0, capacity - registered);
}

export function eventFillPercent(registered: number, capacity: number) {
  if (capacity <= 0) return 0;
  return Math.min(100, Math.round((registered / capacity) * 100));
}

export function eventIsFull(registered: number, capacity: number) {
  return registered >= capacity;
}

export function eventStatus(
  startsAt: string,
  endsAt: string,
  registered: number,
  capacity: number,
  now = new Date(),
): EventStatus {
  const starts = parseCampusInstant(startsAt);
  const ends = parseCampusInstant(endsAt);
  if (ends && ends.getTime() < now.getTime()) return 'ended';
  if (starts && starts.getTime() <= now.getTime()) return 'live';
  if (eventIsFull(registered, capacity)) return 'full';
  return 'upcoming';
}

export function eventStatusLabel(status: EventStatus) {
  if (status === 'live') return 'Happening now';
  if (status === 'ended') return 'Ended';
  if (status === 'full') return 'Waiting list';
  return 'Open';
}

export function eventStatusTone(status: EventStatus): BadgeProps['tone'] {
  if (status === 'live') return 'success';
  if (status === 'full') return 'warn';
  return 'default';
}