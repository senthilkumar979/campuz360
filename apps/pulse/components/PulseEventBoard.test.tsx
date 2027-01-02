import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../app/actions', () => ({
  registerAction: vi.fn(),
}));

import { PulseEventBoard, type PulseEventRow } from './PulseEventBoard';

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

const SAMPLE_EVENTS: PulseEventRow[] = [
  {
    id: 'evt-open',
    title: 'Robotics Workshop',
    description: 'Build a rover.',
    location: 'Lab 2',
    starts_at: '2027-02-01T10:00:00+05:30',
    ends_at: '2027-02-01T12:00:00+05:30',
    capacity: 10,
    pulse_registrations: [{ count: 3 }],
  },
  {
    id: 'evt-full',
    title: 'AI Demo Day',
    description: 'Student demos.',
    location: 'Hall A',
    starts_at: '2027-02-02T10:00:00+05:30',
    ends_at: '2027-02-02T12:00:00+05:30',
    capacity: 5,
    pulse_registrations: [{ count: 5 }],
  },
];

describe('PulseEventBoard (PLS-06)', () => {
  it('stacks Details and Register vertically on mobile and preserves registered-only counts in cards view', () => {
    const html = renderToStaticMarkup(
      <PulseEventBoard
        events={SAMPLE_EVENTS}
        view="cards"
        sort="starts_at"
        dir="asc"
        sortHref={() => '/pulse'}
      />,
    );

    expect(html).toContain('flex w-full flex-col gap-2 sm:w-auto sm:flex-row');
    expect(html).toContain('w-full sm:w-auto');
    expect(html).toContain('Details');
    expect(html).toContain('Register');
    expect(html).toContain('Join waiting list');
    expect(html).toContain('3/10');
    expect(html).toContain('5/5');
  });

  it('renders table view preserving eventRegisteredCount and responsive action stacking', () => {
    const html = renderToStaticMarkup(
      <PulseEventBoard
        events={SAMPLE_EVENTS}
        view="table"
        sort="starts_at"
        dir="asc"
        sortHref={() => '/pulse'}
      />,
    );

    expect(html).toContain('overflow-x-auto');
    expect(html).toContain('flex w-full flex-col gap-2 sm:w-auto sm:flex-row');
    expect(html).toContain('3/10');
    expect(html).toContain('5/5');
  });

  it('renders empty state when there are no events', () => {
    const html = renderToStaticMarkup(
      <PulseEventBoard
        events={[]}
        view="cards"
        sort="starts_at"
        dir="asc"
        sortHref={() => '/pulse'}
      />,
    );

    expect(html).toContain('No events found');
  });
});
