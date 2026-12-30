import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadChangeRequests } from './change-requests-data';

const RESIDENT_ID = 'cd670bab-7424-4c39-b2a3-511e3b5a877b';

function makeRows() {
  return [1, 2, 3, 4].map((n) => ({
    id: `00000000-0000-4000-8000-00000000000${n}`,
    resident_id: RESIDENT_ID,
    reason: `Reason ${n}`,
    status: 'pending',
    created_at: `2026-12-29T10:0${n}:00.000Z`,
  }));
}

function makeSupabaseMock(options: {
  requestsResult: { data: unknown; count: number | null; error: { code: string; message: string } | null };
  profilesResult?: { data: unknown; error: { code: string; message: string } | null };
}) {
  const eq = vi.fn().mockImplementation(() => builder);
  const select = vi.fn().mockImplementation(() => builder);
  const order = vi.fn().mockImplementation(() => builder);
  const range = vi.fn().mockImplementation(() => builder);
  const builder = {
    select,
    order,
    range,
    eq,
    then: (resolve: (v: unknown) => unknown) => Promise.resolve(options.requestsResult).then(resolve),
  };

  const inFn = vi.fn().mockResolvedValue(options.profilesResult ?? { data: [], error: null });
  const profilesSelect = vi.fn().mockReturnValue({ in: inFn });

  const from = vi.fn((table: string) => {
    if (table === 'residence_change_requests') return builder;
    if (table === 'profiles') return { select: profilesSelect };
    throw new Error(`Unexpected table: ${table}`);
  });

  return { supabase: { from } as never, from, select, eq, inFn };
}

describe('loadChangeRequests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads all resident requests using flat columns without joining profiles', async () => {
    const rows = makeRows();
    const { supabase, from, select, eq } = makeSupabaseMock({
      requestsResult: { data: rows, count: 4, error: null },
    });

    const result = await loadChangeRequests(supabase, {
      userId: RESIDENT_ID,
      isAdmin: false,
      statusFilter: 'pending',
      from: 0,
      to: 9,
    });

    expect(result.hasError).toBe(false);
    expect(result.requests).toHaveLength(4);
    expect(result.totalCount).toBe(4);
    expect(select).toHaveBeenCalledWith('id, resident_id, reason, status, created_at', { count: 'exact' });
    expect(eq).toHaveBeenCalledWith('resident_id', RESIDENT_ID);
    expect(from).not.toHaveBeenCalledWith('profiles');
  });

  it('loads pending requests for admin and resolves profile names separately', async () => {
    const rows = makeRows();
    const { supabase, eq, inFn } = makeSupabaseMock({
      requestsResult: { data: rows, count: 4, error: null },
      profilesResult: { data: [{ id: RESIDENT_ID, display_name: 'Asha' }], error: null },
    });

    const result = await loadChangeRequests(supabase, {
      userId: 'admin-1',
      isAdmin: true,
      statusFilter: 'pending',
      from: 0,
      to: 9,
    });

    expect(result.hasError).toBe(false);
    expect(result.requests).toHaveLength(4);
    expect(eq).toHaveBeenCalledWith('status', 'pending');
    expect(inFn).toHaveBeenCalledWith('id', [RESIDENT_ID]);
    expect(result.residentNames.get(RESIDENT_ID)).toBe('Asha');
  });

  it('keeps requests visible for admin even if the separate profiles lookup fails', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { supabase } = makeSupabaseMock({
      requestsResult: { data: makeRows(), count: 4, error: null },
      profilesResult: { data: null, error: { code: '42501', message: 'permission denied' } },
    });

    const result = await loadChangeRequests(supabase, {
      userId: 'admin-1',
      isAdmin: true,
      statusFilter: 'all',
      from: 0,
      to: 9,
    });

    expect(result.hasError).toBe(false);
    expect(result.requests).toHaveLength(4);
    expect(result.residentNames.size).toBe(0);
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it('reports hasError and logs when residence_change_requests SELECT fails', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { supabase } = makeSupabaseMock({
      requestsResult: {
        data: null,
        count: null,
        error: { code: '42501', message: 'permission denied for table residence_change_requests' },
      },
    });

    const result = await loadChangeRequests(supabase, {
      userId: RESIDENT_ID,
      isAdmin: false,
      statusFilter: 'pending',
      from: 0,
      to: 9,
    });

    expect(result.hasError).toBe(true);
    expect(result.requests).toEqual([]);
    expect(errSpy).toHaveBeenCalledWith('[residence:change-requests] select failed', {
      code: '42501',
      message: 'permission denied for table residence_change_requests',
    });
    errSpy.mockRestore();
  });
});
