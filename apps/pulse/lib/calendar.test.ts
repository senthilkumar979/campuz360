import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  groupEventsByDay,
  monthGrid,
  parseCalendarDate,
  sortedEventDays,
  startOfWeek,
  toDateKey,
  type CalendarEvent,
} from './calendar';

describe('calendar campus-time helpers', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('groups events by campus-time (IST) date and skips invalid timestamps', () => {
    const events: CalendarEvent[] = [
      { id: '1', title: 'Before IST midnight', starts_at: '2026-12-30T18:29:59Z' },
      { id: '2', title: 'At IST midnight', starts_at: '2026-12-30T18:30:00Z' },
      { id: '3', title: 'Month rollover IST', starts_at: '2026-12-31T19:00:00Z' },
      { id: '4', title: 'Bad date', starts_at: 'invalid' },
    ];
    const grouped = groupEventsByDay(events);
    expect(Array.from(grouped.keys())).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
    expect(grouped.get('2026-12-30')?.map((event) => event.id)).toEqual(['1']);
    expect(grouped.get('2026-12-31')?.map((event) => event.id)).toEqual(['2']);
    expect(grouped.get('2027-01-01')?.map((event) => event.id)).toEqual(['3']);
  });

  it('returns empty array when given no events', () => {
    expect(sortedEventDays([])).toEqual([]);
  });

  it('sorts days soonest first and events chronologically across mixed offsets', () => {
    const events: CalendarEvent[] = [
      { id: 'd2-b', title: 'Day 2 late', starts_at: '2027-01-05T18:00:00Z' },
      { id: 'd1-c', title: 'Day 1 latest', starts_at: '2026-12-30T20:00:00+05:30' },
      { id: 'd2-a', title: 'Day 2 early', starts_at: '2027-01-05T09:00:00Z' },
      { id: 'd1-a', title: 'Day 1 earliest', starts_at: '2026-12-30T10:00' },
      { id: 'd1-b', title: 'Day 1 middle', starts_at: '2026-12-30T08:00:00Z' },
    ];
    const days = sortedEventDays(events);
    expect(days.map((day) => day.dayKey)).toEqual(['2026-12-30', '2027-01-05']);
    expect(days[0]?.events.map((event) => event.id)).toEqual(['d1-a', 'd1-b', 'd1-c']);
    expect(days[1]?.events.map((event) => event.id)).toEqual(['d2-a', 'd2-b']);
  });

  it('aligns parseCalendarDate, startOfWeek, monthGrid, and toDateKey with campus date keys', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-30T19:00:00Z'));

    const today = parseCalendarDate();
    expect(toDateKey(today)).toBe('2026-12-31');
    expect(toDateKey(startOfWeek(today))).toBe('2026-12-28');

    const gridKeys = monthGrid(parseCalendarDate('2026-12-15')).map(toDateKey);
    expect(gridKeys).toHaveLength(42);
    expect(gridKeys[0]).toBe('2026-11-30');
    expect(gridKeys[41]).toBe('2027-01-10');
  });
});
