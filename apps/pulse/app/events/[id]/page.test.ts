import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const EVENT_ID = '11111111-1111-4111-8111-111111111111';
const ORGANIZER_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_ORGANIZER_ID = '33333333-3333-4333-8333-333333333333';
const ADMIN_ID = '44444444-4444-4444-8444-444444444444';
const STUDENT_ID = '55555555-5555-4555-8555-555555555555';
const ATTENDEE_ID = '66666666-6666-4666-8666-666666666666';
const REG_ID = '77777777-7777-4777-8777-777777777777';

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  getUser: vi.fn(),
  getUserPermissions: vi.fn(),
  createClient: vi.fn(),
  loadCampusInboxPreview: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@campuz360/auth/server', () => ({
  getUser: mocks.getUser,
  getUserPermissions: mocks.getUserPermissions,
  createClient: mocks.createClient,
}));
vi.mock('../../../lib/inbox-preview', () => ({
  loadCampusInboxPreview: mocks.loadCampusInboxPreview,
}));

import EventDetail from './page';

function stringifyTree(node: unknown): string {
  return JSON.stringify(node, (_key, value) => (typeof value === 'function' ? '[fn]' : value));
}

function makeQueryMock(eventData: unknown, ownRegData: unknown, attendeeRegsData: unknown) {
  const attendeeQuerySelects: string[] = [];
  const from = vi.fn((table: string) => {
    if (table === 'pulse_events') {
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: eventData, error: null }),
          })),
        })),
      };
    }

    if (table === 'pulse_registrations') {
      return {
        select: vi.fn((columns: string) => {
          const isAttendeeListQuery = columns.includes('profiles:user_id');
          if (isAttendeeListQuery) {
            attendeeQuerySelects.push(columns);
            return {
              eq: vi.fn().mockResolvedValue({ data: attendeeRegsData, error: null }),
            };
          }
          return {
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn().mockResolvedValue({ data: ownRegData, error: null }),
              })),
            })),
          };
        }),
      };
    }

    throw new Error(`Unexpected table: ${table}`);
  });

  return { from, attendeeQuerySelects };
}

const SAMPLE_EVENT = {
  id: EVENT_ID,
  organizer_id: ORGANIZER_ID,
  title: 'Robotics Showcase',
  description: 'Annual campus demo day',
  location: 'Hall A',
  starts_at: '2026-12-30T10:00:00.000Z',
  ends_at: '2026-12-30T12:00:00.000Z',
  capacity: 50,
};

const SAMPLE_ATTENDEES = [
  {
    id: REG_ID,
    user_id: ATTENDEE_ID,
    status: 'registered',
    profiles: { display_name: 'Secret Attendee' },
  },
];

describe('EventDetail attendee tools authorization (PLS-05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('React', React);
    mocks.loadCampusInboxPreview.mockResolvedValue({
      unreadCount: 0,
      notifications: [],
      signedIn: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows attendee tools and fetches registrations for the event organizer', async () => {
    const db = makeQueryMock(SAMPLE_EVENT, null, SAMPLE_ATTENDEES);
    mocks.getUser.mockResolvedValue({ id: ORGANIZER_ID });
    mocks.getUserPermissions.mockResolvedValue(['pulse.access', 'pulse.organize']);
    mocks.createClient.mockResolvedValue({ from: db.from });

    const rendered = stringifyTree(await EventDetail({ params: Promise.resolve({ id: EVENT_ID }) }));

    expect(db.attendeeQuerySelects).toHaveLength(1);
    expect(rendered).toContain('Update location');
    expect(rendered).toContain('Attendees');
    expect(rendered).toContain('Secret Attendee');
    expect(rendered).toContain('Attended');
  });

  it('shows attendee tools and fetches registrations for a pulse.admin user', async () => {
    const db = makeQueryMock(SAMPLE_EVENT, null, SAMPLE_ATTENDEES);
    mocks.getUser.mockResolvedValue({ id: ADMIN_ID });
    mocks.getUserPermissions.mockResolvedValue(['pulse.admin']);
    mocks.createClient.mockResolvedValue({ from: db.from });

    const rendered = stringifyTree(await EventDetail({ params: Promise.resolve({ id: EVENT_ID }) }));

    expect(db.attendeeQuerySelects).toHaveLength(1);
    expect(rendered).toContain('Update location');
    expect(rendered).toContain('Attendees');
    expect(rendered).toContain('Secret Attendee');
  });

  it('hides attendee tools and skips attendee query for non-organizer with pulse.organize', async () => {
    const ownReg = { id: 'own-reg-1', event_id: EVENT_ID, user_id: OTHER_ORGANIZER_ID, status: 'registered' };
    const db = makeQueryMock(SAMPLE_EVENT, ownReg, SAMPLE_ATTENDEES);
    mocks.getUser.mockResolvedValue({ id: OTHER_ORGANIZER_ID });
    mocks.getUserPermissions.mockResolvedValue(['pulse.access', 'pulse.organize']);
    mocks.createClient.mockResolvedValue({ from: db.from });

    const rendered = stringifyTree(await EventDetail({ params: Promise.resolve({ id: EVENT_ID }) }));

    expect(db.attendeeQuerySelects).toHaveLength(0);
    expect(rendered).toContain('Robotics Showcase');
    expect(rendered).toContain('Cancel registration');
    expect(rendered).not.toContain('Update location');
    expect(rendered).not.toContain('Attendees');
    expect(rendered).not.toContain('Secret Attendee');
  });

  it('hides attendee tools and skips attendee query for an ordinary student', async () => {
    const db = makeQueryMock(SAMPLE_EVENT, null, SAMPLE_ATTENDEES);
    mocks.getUser.mockResolvedValue({ id: STUDENT_ID });
    mocks.getUserPermissions.mockResolvedValue(['pulse.access']);
    mocks.createClient.mockResolvedValue({ from: db.from });

    const rendered = stringifyTree(await EventDetail({ params: Promise.resolve({ id: EVENT_ID }) }));

    expect(db.attendeeQuerySelects).toHaveLength(0);
    expect(rendered).toContain('Robotics Showcase');
    expect(rendered).toContain('Register');
    expect(rendered).not.toContain('Update location');
    expect(rendered).not.toContain('Attendees');
    expect(rendered).not.toContain('Secret Attendee');
  });
});
