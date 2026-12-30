import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CalendarEvent } from '../lib/calendar';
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

const SAMPLE_EVENTS: CalendarEvent[] = [
  { id: 'evt-late', title: 'Later Day Talk', starts_at: '2027-01-05T10:00:00Z' },
  { id: 'evt-b', title: 'Evening Meetup', starts_at: '2026-12-30T20:00:00Z' },
  { id: 'evt-a', title: 'Morning Briefing', starts_at: '2026-12-30T09:00:00Z' },
];

describe('EventCalendar', () => {
  it('renders empty state when there are no events', () => {
    const html = renderToStaticMarkup(
      <EventCalendar view="month" date={new Date(2026, 11, 30)} events={[]} />,
    );
    expect(html).toContain('No events scheduled');
    expect(html).not.toContain('grid-cols-7');
    expect(html).not.toContain('/pulse/events/');
  });

  it('renders mobile single-column agenda ordered soonest first with detail links', () => {
    const html = renderToStaticMarkup(
      <EventCalendar view="month" date={new Date(2026, 11, 30)} events={SAMPLE_EVENTS} />,
    );
    const [agendaHtml = '', gridHtml = ''] = html.split('md:block');

    expect(agendaHtml).toContain('md:hidden');
    expect(agendaHtml).not.toContain('grid-cols-7');

    const firstDayIndex = agendaHtml.indexOf('Dec 30, 2026');
    const secondDayIndex = agendaHtml.indexOf('Jan 5, 2027');
    expect(firstDayIndex).toBeGreaterThan(-1);
    expect(secondDayIndex).toBeGreaterThan(firstDayIndex);

    const morningIndex = agendaHtml.indexOf('Morning Briefing');
    const eveningIndex = agendaHtml.indexOf('Evening Meetup');
    expect(morningIndex).toBeGreaterThan(-1);
    expect(eveningIndex).toBeGreaterThan(morningIndex);

    expect(agendaHtml).toContain('href="/pulse/events/evt-a"');
    expect(agendaHtml).toContain('href="/pulse/events/evt-b"');
    expect(agendaHtml).toContain('href="/pulse/events/evt-late"');

    expect(gridHtml).toContain('grid-cols-7');
    expect(gridHtml).toContain('href="/pulse/events/evt-a"');
    expect(gridHtml).toContain('href="/pulse/events/evt-b"');
  });

  it('renders desktop week grid hidden below md', () => {
    const html = renderToStaticMarkup(
      <EventCalendar view="week" date={new Date(2026, 11, 30)} events={SAMPLE_EVENTS} />,
    );
    expect(html).toContain('hidden overflow-hidden');
    expect(html).toContain('md:block');
    expect(html).toContain('grid-cols-7');
    expect(html).toContain('min-h-[28rem]');
  });
});
