import { describe, expect, it } from 'vitest';
import {
  formatUtcDateHeading,
  groupEventsByDay,
  sortedEventDays,
  utcDateKey,
  type CalendarEvent,
} from './calendar';

describe('calendar UTC helpers', () => {
  it('computes UTC date keys across timezone boundaries', () => {
    expect(utcDateKey('2026-12-30T20:00:00Z')).toBe('2026-12-30');
    expect(utcDateKey('2026-12-30T23:59:59Z')).toBe('2026-12-30');
    expect(utcDateKey('2026-12-31T00:00:00Z')).toBe('2026-12-31');
    expect(utcDateKey('2026-12-31T01:30:00+05:30')).toBe('2026-12-30');
    expect(utcDateKey('not-a-date')).toBe('');
  });

  it('groups events by UTC date and skips invalid timestamps', () => {
    const events: CalendarEvent[] = [
      { id: '1', title: 'Late UTC', starts_at: '2026-12-30T20:00:00Z' },
      { id: '2', title: 'IST next day', starts_at: '2026-12-31T01:30:00+05:30' },
      { id: '3', title: 'UTC midnight', starts_at: '2026-12-31T00:00:00Z' },
      { id: '4', title: 'Bad date', starts_at: 'invalid' },
    ];
    const grouped = groupEventsByDay(events);
    expect(Array.from(grouped.keys())).toEqual(['2026-12-30', '2026-12-31']);
    expect(grouped.get('2026-12-30')?.map((event) => event.id)).toEqual(['1', '2']);
    expect(grouped.get('2026-12-31')?.map((event) => event.id)).toEqual(['3']);
  });

  it('returns empty array when given no events', () => {
    expect(sortedEventDays([])).toEqual([]);
  });

  it('sorts days soonest first and events chronologically within each day', () => {
    const events: CalendarEvent[] = [
      { id: 'd2-b', title: 'Day 2 late', starts_at: '2027-01-05T18:00:00Z' },
      { id: 'd1-c', title: 'Day 1 latest', starts_at: '2026-12-31T01:30:00+05:30' },
      { id: 'd2-a', title: 'Day 2 early', starts_at: '2027-01-05T09:00:00Z' },
      { id: 'd1-a', title: 'Day 1 earliest', starts_at: '2026-12-30T08:00:00Z' },
      { id: 'd1-b', title: 'Day 1 middle', starts_at: '2026-12-30T19:00:00+05:30' },
    ];
    const days = sortedEventDays(events);
    expect(days.map((day) => day.dayKey)).toEqual(['2026-12-30', '2027-01-05']);
    expect(days[0]?.events.map((event) => event.id)).toEqual(['d1-a', 'd1-b', 'd1-c']);
    expect(days[1]?.events.map((event) => event.id)).toEqual(['d2-a', 'd2-b']);
  });

  it('formats UTC date headings without shifting day', () => {
    expect(formatUtcDateHeading('2026-12-30')).toBe('Dec 30, 2026');
    expect(formatUtcDateHeading('2027-01-05')).toBe('Jan 5, 2027');
  });
});
