import { describe, expect, it, vi } from 'vitest';
import type { DashboardClient } from './dashboard-client';
import { getMyUpcomingRegistrations, getOrganizedUpcomingEvents, getUpcomingEvents } from './dashboard-pulse';

const now = new Date('2026-12-27T12:00:00.000Z');
const event = {
  id: 'e1',
  title: 'AI Symposium',
  location: 'Auditorium A',
  starts_at: '2026-12-30T04:30:00.000Z',
  ends_at: '2026-12-30T10:30:00.000Z',
};

function mockUpcoming(result: { data: unknown; error: unknown }) {
  const limit = vi.fn().mockResolvedValue(result);
  const order = vi.fn().mockReturnValue({ limit });
  const gte = vi.fn().mockReturnValue({ order });
  const select = vi.fn().mockReturnValue({ gte });
  const from = vi.fn().mockReturnValue({ select });
  return { supabase: { from } as unknown as DashboardClient, from, gte };
}

function mockOrganized(result: { data: unknown; error: unknown }) {
  const limit = vi.fn().mockResolvedValue(result);
  const order = vi.fn().mockReturnValue({ limit });
  const gte = vi.fn().mockReturnValue({ order });
  const eq = vi.fn().mockReturnValue({ gte });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  return { supabase: { from } as unknown as DashboardClient, from };
}

function mockRegistrations(result: { data: unknown; error: unknown }) {
  const inFn = vi.fn().mockResolvedValue(result);
  const eq = vi.fn().mockReturnValue({ in: inFn });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  return { supabase: { from } as unknown as DashboardClient, from };
}

describe('pulse dashboard loaders', () => {
  it('skips upcoming events without pulse.access', async () => {
    const { supabase, from } = mockUpcoming({ data: [event], error: null });
    await expect(getUpcomingEvents(supabase, ['flow.access'], now)).resolves.toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });

  it('returns upcoming campus events', async () => {
    const { supabase, gte } = mockUpcoming({ data: [event], error: null });
    await expect(getUpcomingEvents(supabase, ['pulse.access'], now)).resolves.toEqual([event]);
    expect(gte).toHaveBeenCalledWith('ends_at', now.toISOString());
  });

  it('returns an empty event list when the query fails', async () => {
    const { supabase } = mockUpcoming({ data: null, error: new Error('query failed') });
    await expect(getUpcomingEvents(supabase, ['pulse.access'], now)).resolves.toEqual([]);
  });

  it('keeps only upcoming registrations', async () => {
    const { supabase } = mockRegistrations({
      data: [
        { status: 'registered', pulse_events: event },
        { status: 'waitlisted', pulse_events: { ...event, id: 'old', ends_at: '2026-12-01T10:00:00.000Z' } },
      ],
      error: null,
    });
    await expect(getMyUpcomingRegistrations(supabase, 'user-9', ['pulse.access'], now)).resolves.toEqual([
      { ...event, registration: 'registered' },
    ]);
  });

  it('skips organized events without organizer permissions', async () => {
    const { supabase, from } = mockOrganized({ data: [event], error: null });
    await expect(getOrganizedUpcomingEvents(supabase, 'user-9', ['pulse.access'], now)).resolves.toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });
});
