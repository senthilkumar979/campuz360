import { describe, expect, it, vi } from 'vitest';
import type { DashboardClient } from './dashboard-client';
import { getMyHousing, getOpenMaintenanceCount } from './dashboard-residence';

function mockHousing(result: { data: unknown; error: unknown }) {
  const limit = vi.fn().mockResolvedValue(result);
  const order = vi.fn().mockReturnValue({ limit });
  const isFn = vi.fn().mockReturnValue({ order });
  const eq = vi.fn().mockReturnValue({ is: isFn });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  return { supabase: { from } as unknown as DashboardClient, from };
}

function mockMaintenance(result: { count: number | null; error: unknown }) {
  const inFn = vi.fn().mockResolvedValue(result);
  const select = vi.fn().mockReturnValue({ in: inFn });
  const from = vi.fn().mockReturnValue({ select });
  return { supabase: { from } as unknown as DashboardClient, from };
}

describe('residence dashboard loaders', () => {
  it('skips housing without residence.access', async () => {
    const { supabase, from } = mockHousing({ data: [], error: null });
    await expect(getMyHousing(supabase, 'user-9', ['flow.access'])).resolves.toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it('returns the current allocation', async () => {
    const { supabase } = mockHousing({
      data: [
        {
          id: 'al1',
          start_date: '2026-09-01',
          residence_rooms: { room_number: '101', residence_buildings: { name: 'Demo Hall 01' } },
        },
      ],
      error: null,
    });
    await expect(getMyHousing(supabase, 'user-1', ['residence.access'])).resolves.toEqual({
      id: 'al1',
      start_date: '2026-09-01',
      room: '101',
      building: 'Demo Hall 01',
    });
  });

  it('returns null when the housing query fails', async () => {
    const { supabase } = mockHousing({ data: null, error: new Error('query failed') });
    await expect(getMyHousing(supabase, 'user-1', ['residence.access'])).resolves.toBeNull();
  });

  it('hides the maintenance queue from residents', async () => {
    const { supabase, from } = mockMaintenance({ count: 4, error: null });
    await expect(getOpenMaintenanceCount(supabase, ['residence.access'])).resolves.toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it('counts open tickets for maintenance staff', async () => {
    const { supabase } = mockMaintenance({ count: 2, error: null });
    await expect(getOpenMaintenanceCount(supabase, ['residence.maintenance'])).resolves.toBe(2);
  });

  it('returns null when the maintenance query fails', async () => {
    const { supabase } = mockMaintenance({ count: null, error: new Error('query failed') });
    await expect(getOpenMaintenanceCount(supabase, ['residence.admin'])).resolves.toBeNull();
  });
});
