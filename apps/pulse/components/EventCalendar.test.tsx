
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { parseCalendarDate, type CalendarEvent } from '../lib/calendar';
import { EventCalendar } from './EventCalendar';

const globalWithReact = globalThis as unknown as Record<string, unknown>;
let previousReact: unknown;

beforeAll(() => {
  previousReact = globalWithReact.React;
  globalWithReact.React = React;
});

afterAll(() => {
  if (previousReact === undefined) {
    delete globalWithReact.React;
  } else {
    globalWithReact.React = previousReact;
  }
});

afterEach(() => {
  vi.useRealTimers();
});

const SAMPLE_EVENTS: CalendarEvent[] = [
  { id: 'evt-late', title: 'Later Day Talk', starts_at: '2027-01-05T10:00:00Z' },
  { id: 'evt-b', title: 'Evening Meetup', starts_at: '2026-12-30T20:00:00Z' },
  { id: 'evt-a', title: 'Morning Briefing', starts_at: '2026-12-30T09:00:00Z' },
  { id: 'evt-nov', title: 'Nov Overflow Talk', starts_at: '2026-11-30T10:00:00+05:30' },
  { id: 'evt-dec-late', title: 'Evening Meetup', starts_at: '2026-12-30T16:00:00+05:30' },
  { id: 'evt-dec-early', title: 'Morning Briefing', starts_at: '2026-12-30T09:00:00+05:30' },
  { id: 'evt-dec-ist-next', title: 'New Year IST Event', starts_at: '2026-12-31T19:00:00Z' },
  { id: 'evt-jan-overflow', title: 'Jan Overflow Talk', starts_at: '2027-01-03T11:00:00+05:30' },
  { id: 'evt-feb', title: 'February Summit', starts_at: '2027-02-10T10:00:00+05:30' },
];

describe('EventCalendar', () => {
  it('renders empty state when there are no events', () => {
    const html = renderToStaticMarkup(
      <EventCalendar
        view="month"
        date={parseCalendarDate('2026-12-30')}
        events={[]}
      />,
    );

    expect(html).toContain('No events scheduled');
    expect(html).not.toContain('grid-cols-7');
    expect(html).not.toContain('/pulse/events/');
  });

  it('renders global empty state when there are no valid events', () => {
    const html = renderToStaticMarkup(
      <EventCalendar
        view="month"
        date={parseCalendarDate('2026-12-30')}
        events={[{ id: 'bad', title: 'Invalid', starts_at: 'not-a-date' }]}
      />,
    );

    expect(html).toContain('No events scheduled');
    expect(html).not.toContain('grid-cols-7');
    expect(html).not.toContain('/pulse/events/');
  });

  it('renders mobile agenda in chronological order with event links', () => {
    const html = renderToStaticMarkup(
      <EventCalendar
        view="month"
        date={parseCalendarDate('2026-12-15')}
        events={SAMPLE_EVENTS}
      />,
    );

    const [agendaHtml = ''] = html.split('md:block');

    expect(agendaHtml).toContain('md:hidden');
    expect(agendaHtml).toContain('href="/pulse/events/evt-dec-early"');
    expect(agendaHtml).toContain('href="/pulse/events/evt-dec-late"');

    const morningIndex = agendaHtml.indexOf('Morning Briefing');
    const eveningIndex = agendaHtml.indexOf('Evening Meetup');

    expect(morningIndex).toBeGreaterThan(-1);
    expect(eveningIndex).toBeGreaterThan(morningIndex);
  });

  it('filters mobile month agenda to the selected month while preserving desktop overflow days', () => {
    const html = renderToStaticMarkup(
      <EventCalendar
        view="month"
        date={parseCalendarDate('2026-12-15')}
        events={SAMPLE_EVENTS}
      />,
    );

    const [agendaHtml = '', gridHtml = ''] = html.split('md:block');

    expect(agendaHtml).toContain('Dec 30, 2026');
    expect(agendaHtml).not.toContain('Nov Overflow Talk');
    expect(agendaHtml).not.toContain('Jan Overflow Talk');
    expect(agendaHtml).not.toContain('February Summit');

    expect(gridHtml).toContain('grid-cols-7');
    expect(gridHtml).toContain('Nov Overflow Talk');
    expect(gridHtml).toContain('Jan Overflow Talk');
  });

  it('filters mobile week agenda across month and year boundaries', () => {
    const html = renderToStaticMarkup(
      <EventCalendar
        view="week"
        date={parseCalendarDate('2026-12-30')}
        events={SAMPLE_EVENTS}
      />,
    );

    const [agendaHtml = '', gridHtml = ''] = html.split('md:block');

    expect(agendaHtml).toContain('href="/pulse/events/evt-a"');
    expect(agendaHtml).toContain('href="/pulse/events/evt-b"');
    expect(agendaHtml).toContain('Dec 30, 2026');
    expect(agendaHtml).toContain('Jan 1, 2027');
    expect(agendaHtml).toContain('href="/pulse/events/evt-dec-ist-next"');
    expect(agendaHtml).not.toContain('Nov Overflow Talk');
    expect(agendaHtml).not.toContain('February Summit');

    expect(gridHtml).toContain('grid-cols-7');
  });

  it('shows mobile empty state when the selected month or week has no events', () => {
    const monthHtml = renderToStaticMarkup(
      <EventCalendar
        view="month"
        date={parseCalendarDate('2027-03-10')}
        events={SAMPLE_EVENTS}
      />,
    );

    const [monthAgenda = '', monthGridHtml = ''] = monthHtml.split('md:block');

    expect(monthAgenda).toContain('No events this month');
    expect(monthGridHtml).toContain('grid-cols-7');

    const weekHtml = renderToStaticMarkup(
      <EventCalendar
        view="week"
        date={parseCalendarDate('2027-01-20')}
        events={SAMPLE_EVENTS}
      />,
    );

    const [weekAgenda = '', weekGridHtml = ''] = weekHtml.split('md:block');

    expect(weekAgenda).toContain('No events this week');
    expect(weekGridHtml).toContain('grid-cols-7');
  });

  it('renders desktop week grid hidden below md', () => {
    const html = renderToStaticMarkup(
      <EventCalendar
        view="week"
        date={parseCalendarDate('2026-12-30')}
        events={SAMPLE_EVENTS}
      />,
    );

    expect(html).toContain('hidden overflow-hidden');
    expect(html).toContain('md:block');
    expect(html).toContain('grid-cols-7');
    expect(html).toContain('min-h-[28rem]');
  });

  it('highlights today using campus time (IST) rather than UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-30T19:00:00Z'));

    const html = renderToStaticMarkup(
      <EventCalendar
        view="month"
        date={parseCalendarDate('2026-12-15')}
        events={[
          { id: 'd30', title: 'Dec 30 event', starts_at: '2026-12-30T10:00:00+05:30' },
          { id: 'd31', title: 'Dec 31 event', starts_at: '2026-12-30T19:00:00Z' },
        ]}
      />,
    );

    const [agendaHtml = ''] = html.split('md:block');
    const sections = agendaHtml.split('</section>');
    const dec30Section = sections[0] ?? '';
    const dec31Section = sections[1] ?? '';

    expect(dec30Section).toContain('bg-card');
    expect(dec31Section).toContain('bg-primary/5');
    expect(dec31Section).toContain('text-primary-dark');
  });

  it('uses semantic surface and shadow tokens without hardcoded white backgrounds (PLS-06)', () => {
    const html = renderToStaticMarkup(
      <EventCalendar
        view="month"
        date={parseCalendarDate('2026-12-15')}
        events={SAMPLE_EVENTS}
      />,
    );

    expect(html).toContain('bg-card');
    expect(html).toContain('shadow-sm');
    expect(html).toContain('break-words');
    expect(html).not.toContain('bg-white');
    expect(html).not.toContain('rgba(15,23,42,0.55)');
  });
});
