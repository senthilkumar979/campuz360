import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import { createClient } from '@campuz360/auth/server';
import { reportMaintenanceAction } from '../actions';
import { updateTicketStatusAction } from './actions';

const { mockGetUser, mockGetUserPermissions, mockUserHasPermission } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockGetUserPermissions: vi.fn().mockResolvedValue(['residence.maintenance']),
  mockUserHasPermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('@campuz360/auth/server', () => ({
  createClient: vi.fn(),
  getUser: mockGetUser,
  getActiveUser: mockGetUser,
  getUserPermissions: mockGetUserPermissions,
  userHasPermission: mockUserHasPermission,
}));

vi.mock('@campuz360/ui', () => ({
  campusOk: (title: string, extras: Record<string, unknown> = {}) => ({ ok: true, title, ...extras }),
  campusFail: (title: string, description?: string) => ({ ok: false, title, description }),
  campusDateKey: () => '2026-12-29',
  campusNowIso: () => '2026-12-29T00:00:00.000Z',
  richTextToPlain: (value: string) => value.replace(/<[^>]+>/g, '').trim(),
  sanitizeRichText: (value: string) => value.trim(),
}));

function buildForm(fields: Record<string, string>) {
  const formData = new FormData();
  for (const [k, v] of Object.entries(fields)) formData.set(k, v);
  return formData;
}

describe('reportMaintenanceAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks unauthenticated or suspended users before touching Supabase', async () => {
    mockGetUser.mockResolvedValue(null);

    const result = await reportMaintenanceAction(
      buildForm({ title: 'Leaky tap', location: 'Room 101', description: 'Water drips steadily.' }),
    );
    expect(result).toEqual({ ok: false, title: 'Sign in required' });
    expect(createClient).not.toHaveBeenCalled();
  });

  it('inserts using the authenticated user id and ignores any spoofed resident_id', async () => {
    mockGetUser.mockResolvedValue({ id: 'resident-1' } as never);
    const insert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn().mockReturnValue({ insert });
    vi.mocked(createClient).mockResolvedValue({ from } as never);

    const result = await reportMaintenanceAction(
      buildForm({
        resident_id: 'other-user-999',
        title: 'Leaky tap',
        location: 'Room 101',
        description: 'Water drips steadily.',
      }),
    );

    expect(result).toEqual({ ok: true, title: 'Issue reported', description: 'Leaky tap' });
    expect(from).toHaveBeenCalledWith('residence_maintenance');
    expect(insert).toHaveBeenCalledWith({
      resident_id: 'resident-1',
      title: 'Leaky tap',
      location: 'Room 101',
      description: 'Water drips steadily.',
    });
    expect(revalidatePath).toHaveBeenCalledWith('/residence/maintenance');
  });

  it('logs the Supabase error code/message and returns a safe failure on 42501', async () => {
    mockGetUser.mockResolvedValue({ id: 'resident-1' } as never);
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const insert = vi.fn().mockResolvedValue({
      error: { code: '42501', message: 'permission denied for table residence_maintenance' },
    });
    vi.mocked(createClient).mockResolvedValue({ from: vi.fn().mockReturnValue({ insert }) } as never);

    const result = await reportMaintenanceAction(
      buildForm({ title: 'Leaky tap', location: 'Room 101', description: 'Water drips steadily.' }),
    );

    expect(result).toEqual({ ok: false, title: 'Could not report issue' });
    expect(errSpy).toHaveBeenCalledWith('[residence:maintenance] insert failed', {
      code: '42501',
      message: 'permission denied for table residence_maintenance',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });
});

const TICKET_ID = '22222222-2222-4222-8222-222222222222';

function mockTicketUpdate(options: {
  row: { id: string; status: string } | null;
  updated?: { id: string } | null;
  updateError?: { code: string; message: string } | null;
}) {
  const maybeSingleSelect = vi.fn().mockResolvedValue({ data: options.row, error: null });
  const maybeSingleUpdate = vi.fn().mockResolvedValue({
    data: options.updated ?? null,
    error: options.updateError ?? null,
  });
  const eqStatus = vi.fn().mockReturnValue({
    select: vi.fn().mockReturnValue({ maybeSingle: maybeSingleUpdate }),
  });
  const eqId = vi.fn().mockReturnValue({ eq: eqStatus });
  const update = vi.fn().mockReturnValue({ eq: eqId });
  const select = vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleSelect }) });
  const from = vi.fn().mockReturnValue({ select, update });
  vi.mocked(createClient).mockResolvedValue({ from } as never);
  return { update, eqId, eqStatus };
}

describe('updateTicketStatusAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUserPermissions.mockResolvedValue(['residence.maintenance']);
  });

  it('blocks unauthenticated and non-staff users before touching Supabase', async () => {
    mockGetUser.mockResolvedValue(null);
    expect(await updateTicketStatusAction(buildForm({ id: TICKET_ID, status: 'in_progress' }))).toEqual({
      ok: false,
      title: 'Sign in required',
    });
    expect(createClient).not.toHaveBeenCalled();

    mockGetUser.mockResolvedValue({ id: 'resident-1' } as never);
    mockGetUserPermissions.mockResolvedValue(['residence.access']);
    expect(await updateTicketStatusAction(buildForm({ id: TICKET_ID, status: 'closed' }))).toMatchObject({
      ok: false,
      title: 'Access denied',
    });
    expect(createClient).not.toHaveBeenCalled();
  });

  it('rejects invalid input and invalid transitions', async () => {
    mockGetUser.mockResolvedValue({ id: 'staff-1' } as never);
    expect((await updateTicketStatusAction(buildForm({ id: 'bad', status: 'in_progress' }))).ok).toBe(false);
    expect(createClient).not.toHaveBeenCalled();

    const { update } = mockTicketUpdate({ row: { id: TICKET_ID, status: 'closed' } });
    expect(await updateTicketStatusAction(buildForm({ id: TICKET_ID, status: 'in_progress' }))).toMatchObject({
      ok: false,
      title: 'Invalid status change',
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('moves open ticket to in_progress without setting closed_at', async () => {
    mockGetUser.mockResolvedValue({ id: 'staff-1' } as never);
    const { update, eqId, eqStatus } = mockTicketUpdate({
      row: { id: TICKET_ID, status: 'open' },
      updated: { id: TICKET_ID },
    });
    const result = await updateTicketStatusAction(buildForm({ id: TICKET_ID, status: 'in_progress' }));
    expect(result.ok).toBe(true);
    expect(update).toHaveBeenCalledWith({ status: 'in_progress' });
    expect(eqId).toHaveBeenCalledWith('id', TICKET_ID);
    expect(eqStatus).toHaveBeenCalledWith('status', 'open');
    expect(revalidatePath).toHaveBeenCalledWith('/residence/maintenance');
  });

  it('moves in_progress ticket to closed with closed_at timestamp', async () => {
    mockGetUser.mockResolvedValue({ id: 'admin-1' } as never);
    mockGetUserPermissions.mockResolvedValue(['residence.admin']);
    const { update } = mockTicketUpdate({
      row: { id: TICKET_ID, status: 'in_progress' },
      updated: { id: TICKET_ID },
    });
    const result = await updateTicketStatusAction(buildForm({ id: TICKET_ID, status: 'closed' }));
    expect(result).toEqual({ ok: true, title: 'Ticket closed' });
    expect(update).toHaveBeenCalledWith({ status: 'closed', closed_at: '2026-12-29T00:00:00.000Z' });
  });

  it('logs and fails safely when update is blocked by RLS or conflict', async () => {
    mockGetUser.mockResolvedValue({ id: 'staff-1' } as never);
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockTicketUpdate({
      row: { id: TICKET_ID, status: 'open' },
      updated: null,
      updateError: { code: '42501', message: 'new row violates row-level security policy' },
    });
    const result = await updateTicketStatusAction(buildForm({ id: TICKET_ID, status: 'closed' }));
    expect(result).toEqual({ ok: false, title: 'Could not update ticket', description: 'Please refresh and try again.' });
    expect(errSpy).toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });
});
