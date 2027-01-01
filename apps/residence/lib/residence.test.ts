import { describe, expect, it } from 'vitest';
import {
  checkRoomAvailability,
  countActiveAllocations,
  isRoomStatus,
  validateAnnouncementInput,
  validateBuildingInput,
  validateMaintenanceInput,
  validateRoomChangeReason,
} from './residence';

const identity = (value: string) => value;
const stripTags = (value: string) => value.replace(/<[^>]+>/g, '');

function makeForm(entries: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(entries)) form.set(key, value);
  return form;
}

describe('countActiveAllocations & checkRoomAvailability', () => {
  it('excludes checked-out allocations from active count', () => {
    expect(
      countActiveAllocations([
        { checked_out_at: null },
        { checked_out_at: '2026-12-01T00:00:00Z' },
        {},
      ]),
    ).toBe(2);
  });

  it('rejects missing, maintenance, and full rooms', () => {
    expect(checkRoomAvailability(null)).toMatchObject({ ok: false, title: 'Room not found' });
    expect(checkRoomAvailability({ status: 'maintenance', capacity: 2, residence_allocations: [] })).toMatchObject({
      ok: false,
      title: 'Room unavailable',
    });
    expect(
      checkRoomAvailability({ status: 'occupied', capacity: 1, residence_allocations: [{ checked_out_at: null }] }),
    ).toMatchObject({ ok: false, title: 'Room full' });
  });

  it('allows assignment when previous occupant checked out', () => {
    expect(
      checkRoomAvailability({
        status: 'available',
        capacity: 1,
        residence_allocations: [{ checked_out_at: '2026-12-01T00:00:00Z' }],
      }),
    ).toEqual({ ok: true });
  });
});

describe('isRoomStatus', () => {
  it('accepts only allowed statuses', () => {
    expect(isRoomStatus('available')).toBe(true);
    expect(isRoomStatus('maintenance')).toBe(true);
    expect(isRoomStatus('occupied')).toBe(true);
    expect(isRoomStatus('closed')).toBe(false);
  });
});

describe('validateBuildingInput', () => {
  it('validates building name and integer room counts', () => {
    expect(validateBuildingInput(makeForm({ name: '   ', rooms: '5' }))).toMatchObject({ ok: false });
    expect(validateBuildingInput(makeForm({ name: 'North', rooms: '-1' }))).toMatchObject({ ok: false });
    expect(validateBuildingInput(makeForm({ name: 'North', rooms: '2.5' }))).toMatchObject({ ok: false });
    expect(validateBuildingInput(makeForm({ name: ' North ', rooms: '10' }))).toEqual({
      ok: true,
      name: 'North',
      rooms: 10,
    });
  });
});

describe('validateMaintenanceInput', () => {
  it('rejects short plain-text HTML and invalid fields with specific errors', () => {
    expect(
      validateMaintenanceInput(makeForm({ title: 'Leak', location: '101', description: '<p>hi</p>' }), identity, stripTags),
    ).toMatchObject({ ok: false, error: expect.stringMatching(/3 characters/i) });
    expect(
      validateMaintenanceInput(makeForm({ title: '  ', location: '101', description: 'Water leak here' }), identity, stripTags),
    ).toMatchObject({ ok: false, error: expect.stringMatching(/title/i) });
    expect(
      validateMaintenanceInput(makeForm({ title: 'Leak', location: ' ', description: 'Water leak here' }), identity, stripTags),
    ).toMatchObject({ ok: false, error: expect.stringMatching(/location/i) });
  });

  it('trims valid maintenance inputs', () => {
    expect(
      validateMaintenanceInput(
        makeForm({ title: '  Sink leak  ', location: ' Room 101 ', description: '<p>Slow drip</p>' }),
        identity,
        stripTags,
      ),
    ).toEqual({
      ok: true,
      data: { title: 'Sink leak', location: 'Room 101', description: '<p>Slow drip</p>' },
    });
  });
});

describe('validateRoomChangeReason & validateAnnouncementInput', () => {
  it('enforces trimmed non-empty bounded reason', () => {
    expect(validateRoomChangeReason(makeForm({ reason: '   ' }))).toMatchObject({ ok: false });
    expect(validateRoomChangeReason(makeForm({ reason: 'a'.repeat(1001) }))).toMatchObject({ ok: false });
    expect(validateRoomChangeReason(makeForm({ reason: ' Closer to lab ' }))).toEqual({
      ok: true,
      reason: 'Closer to lab',
    });
  });

  it('requires buildingId, title, and content for announcements', () => {
    expect(validateAnnouncementInput(makeForm({ buildingId: '', title: 'A', content: 'B' }))).toMatchObject({ ok: false });
    expect(validateAnnouncementInput(makeForm({ buildingId: 'b1', title: ' Water ', content: ' Off ' }))).toEqual({
      ok: true,
      buildingId: 'b1',
      title: 'Water',
      content: 'Off',
    });
  });
});
