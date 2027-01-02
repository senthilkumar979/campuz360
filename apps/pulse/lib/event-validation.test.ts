import { describe, expect, it } from 'vitest';
import {
  END_BEFORE_START_MESSAGE,
  INVALID_EVENT_FIELDS_MESSAGE,
  INVALID_EVENT_SCHEDULE_MESSAGE,
  parsePulseEventInput,
} from './event-validation';

function buildEventForm(overrides: Record<string, string> = {}) {
  const formData = new FormData();
  const values: Record<string, string> = {
    title: 'Campus Demo Day',
    description: 'Student showcases and Q&A.',
    location: 'Main Auditorium',
    capacity: '50',
    startsAt: '2027-01-10T10:00',
    endsAt: '2027-01-10T12:00',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value);
  }
  return formData;
}

describe('parsePulseEventInput', () => {
  it('accepts valid event input and converts times to IST ISO', () => {
    const result = parsePulseEventInput(buildEventForm());
    expect(result).toEqual({
      ok: true,
      data: {
        title: 'Campus Demo Day',
        description: 'Student showcases and Q&amp;A.',
        location: 'Main Auditorium',
        capacity: 50,
        startsAt: '2027-01-10T10:00:00+05:30',
        endsAt: '2027-01-10T12:00:00+05:30',
      },
    });
  });

  it('rejects end time earlier than start time', () => {
    const result = parsePulseEventInput(
      buildEventForm({
        startsAt: '2027-01-10T14:00',
        endsAt: '2027-01-10T12:00',
      }),
    );
    expect(result).toEqual({ ok: false, message: END_BEFORE_START_MESSAGE });
  });

  it('accepts end time equal to start time', () => {
    const result = parsePulseEventInput(
      buildEventForm({
        startsAt: '2027-01-10T14:00',
        endsAt: '2027-01-10T14:00',
      }),
    );
    expect(result.ok).toBe(true);
  });

  it('rejects invalid start or end timestamps', () => {
    const result = parsePulseEventInput(
      buildEventForm({
        startsAt: 'not-a-date',
        endsAt: '2027-01-10T12:00',
      }),
    );
    expect(result).toEqual({ ok: false, message: INVALID_EVENT_SCHEDULE_MESSAGE });
  });

  it('rejects invalid non-schedule fields with fallback message', () => {
    const result = parsePulseEventInput(buildEventForm({ title: 'Hi' }));
    expect(result).toEqual({ ok: false, message: INVALID_EVENT_FIELDS_MESSAGE });
  });
});
