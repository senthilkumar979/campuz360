import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EventCard, type PulseEventCardData } from './EventCard';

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

const SAMPLE_EVENT: PulseEventCardData = {
  id: 'evt-1',
  title: 'ExtraordinarilyLongCampusEventTitleForNarrow375pxViewports',
  description: 'Join students for a hands-on design and engineering workshop.',
  location: 'MainAuditoriumBuildingNorthWingSecondFloor',
  starts_at: '2027-02-01T10:00:00+05:30',
  ends_at: '2027-02-01T12:00:00+05:30',
  capacity: 20,
};

describe('EventCard (PLS-06)', () => {
  it('applies Pulse accent #0369a1, responsive wrapping, and semantic tokens', () => {
    const html = renderToStaticMarkup(
      <EventCard event={SAMPLE_EVENT} registered={12} />,
    );

    expect(html).toContain('#0369a1');
    expect(html).toContain('break-words');
    expect(html).toContain('min-w-0');
    expect(html).toContain('flex-col gap-3 sm:flex-row');
    expect(html).toContain('w-full shrink-0 sm:w-36');
    expect(html).toContain('12/20');
    expect(html).toContain('8 seats left');
  });

  it('shows waiting list state when registered count meets capacity', () => {
    const html = renderToStaticMarkup(
      <EventCard event={SAMPLE_EVENT} registered={20} />,
    );

    expect(html).toContain('Waiting list');
    expect(html).toContain('20/20');
    expect(html).toContain('bg-warn');
    expect(html).toContain('100% full');
  });
});
