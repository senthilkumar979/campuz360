import { describe, expect, it } from 'vitest';
import {
  ACTIVE_REGISTRATION_STATUSES,
  eventExcerpt,
  eventFillPercent,
  eventIsFull,
  eventRegisteredCount,
  eventSeatsLeft,
  eventStatus,
  eventStatusLabel,
} from './event-display';

describe('event display helpers', () => {
  it('trims excerpts and leaves short text intact', () => {
    expect(eventExcerpt('Campus talk')).toBe('Campus talk');
    expect(eventExcerpt('abcdefghij', 6)).toBe('abcdef…');
  });

  it('computes remaining seats and fill', () => {
    expect(eventSeatsLeft(12, 50)).toBe(38);
    expect(eventSeatsLeft(60, 50)).toBe(0);
    expect(eventFillPercent(25, 50)).toBe(50);
    expect(eventIsFull(50, 50)).toBe(true);
  });

  it('labels event status from schedule and capacity', () => {
    const now = new Date('2026-12-27T12:00:00.000Z');
    expect(eventStatus('2026-12-28T10:00:00.000Z', '2026-12-28T12:00:00.000Z', 2, 10, now)).toBe('upcoming');
    expect(eventStatus('2026-12-28T10:00:00.000Z', '2026-12-28T12:00:00.000Z', 10, 10, now)).toBe('full');
    expect(eventStatus('2026-12-27T10:00:00.000Z', '2026-12-27T14:00:00.000Z', 2, 10, now)).toBe('live');
    expect(eventStatus('2026-12-26T10:00:00.000Z', '2026-12-26T12:00:00.000Z', 2, 10, now)).toBe('ended');
    expect(eventStatusLabel('live')).toBe('Happening now');
  });

  it('extracts active registered count and counts only registered rows', () => {
    expect(ACTIVE_REGISTRATION_STATUSES).toEqual(['registered']);
    expect(eventRegisteredCount({ pulse_registrations: [{ count: 4 }] })).toBe(4);
    expect(eventRegisteredCount({ pulse_registrations: [] })).toBe(0);
    expect(eventRegisteredCount({})).toBe(0);
    expect(eventRegisteredCount(null)).toBe(0);
  });
});
