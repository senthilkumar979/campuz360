import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import { createClient, userHasPermission } from '@campuz360/auth/server';
import { getActiveResidentUser } from '../../lib/active-user';
import { decideRoomChangeAction } from './actions';

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('@campuz360/auth/server', () => ({
  createClient: vi.fn(),
  userHasPermission: vi.fn(),
}));

vi.mock('../../lib/active-user', () => ({
  getActiveResidentUser: vi.fn(),
}));

vi.mock('@campuz360/ui', () => ({
  campusOk: (title: string, extras: Record<string, unknown> = {}) => ({ ok: true, title, ...extras }),
  campusFail: (title: string, description?: string) => ({ ok: false, title, description }),
}));

const REQUEST_ID = '11111111-1111-4111-8111-111111111111';

function buildForm(requestId: string, decision: string) {
  const formData = new FormData();
  formData.set('requestId', requestId);
  formData.set('decision', decision);
  return formData;
}

function mockSupabase(options: {
  row: { id: string; status: string } | null;
  fetchError?: { message: string } | null;
  updated?: { id: string } | null;
  updateError?: { message: string } | null;
}) {
  const maybeSingleSelect = vi.fn().mockResolvedValue({
    data: options.row,
    error: options.fetchError ?? null,
  });
  const maybeSingleUpdate = vi.fn().mockResolvedValue({
    data: options.updated ?? null,
    error: options.updateError ?? null,
  });
  const updateEqStatus = vi.fn().mockReturnValue({
    select: vi.fn().mockReturnValue({ maybeSingle: maybeSingleUpdate }),
  });
  const updateEqId = vi.fn().mockReturnValue({ eq: updateEqStatus });
  const update = vi.fn().mockReturnValue({ eq: updateEqId });
  const select = vi.fn().mockReturnValue({
    eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleSelect }),
  });
  const from = vi.fn().mockReturnValue({ select, update });

  vi.mocked(createClient).mockResolvedValue({ from } as never);
  return { from, update, updateEqId, updateEqStatus };
}

describe('decideRoomChangeAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks unauthenticated or suspended users', async () => {
    vi.mocked(getActiveResidentUser).mockResolvedValue(null);

    const result = await decideRoomChangeAction(buildForm(REQUEST_ID, 'approve'));
    expect(result).toEqual({ ok: false, title: 'Sign in required' });
    expect(userHasPermission).not.toHaveBeenCalled();
    expect(createClient).not.toHaveBeenCalled();
  });

  it('blocks non-admin users without calling the database', async () => {
    vi.mocked(getActiveResidentUser).mockResolvedValue({ id: 'user-1' } as never);
    vi.mocked(userHasPermission).mockResolvedValue(false);

    const result = await decideRoomChangeAction(buildForm(REQUEST_ID, 'approve'));
    expect(result.ok).toBe(false);
    expect(userHasPermission).toHaveBeenCalledWith('user-1', 'residence.admin');
    expect(createClient).not.toHaveBeenCalled();
  });

  it('rejects invalid input before querying the database', async () => {
    vi.mocked(getActiveResidentUser).mockResolvedValue({ id: 'admin-1' } as never);
    vi.mocked(userHasPermission).mockResolvedValue(true);

    const result = await decideRoomChangeAction(buildForm('not-a-uuid', 'approve'));
    expect(result.ok).toBe(false);
    expect(createClient).not.toHaveBeenCalled();
  });

  it('rejects updating an already decided request', async () => {
    vi.mocked(getActiveResidentUser).mockResolvedValue({ id: 'admin-1' } as never);
    vi.mocked(userHasPermission).mockResolvedValue(true);
    const { update } = mockSupabase({ row: { id: REQUEST_ID, status: 'approved' } });

    const result = await decideRoomChangeAction(buildForm(REQUEST_ID, 'reject'));
    expect(result).toEqual({
      ok: false,
      title: 'Already decided',
      description: 'Only pending room-change requests can be updated.',
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('approves a pending request by updating status only', async () => {
    vi.mocked(getActiveResidentUser).mockResolvedValue({ id: 'admin-1' } as never);
    vi.mocked(userHasPermission).mockResolvedValue(true);
    const { from, update, updateEqId, updateEqStatus } = mockSupabase({
      row: { id: REQUEST_ID, status: 'pending' },
      updated: { id: REQUEST_ID },
    });

    const result = await decideRoomChangeAction(buildForm(REQUEST_ID, 'approve'));
    expect(result.ok).toBe(true);
    expect(from).toHaveBeenCalledWith('residence_change_requests');
    expect(from).not.toHaveBeenCalledWith('residence_allocations');
    expect(from).not.toHaveBeenCalledWith('residence_rooms');
    expect(update).toHaveBeenCalledWith({ status: 'approved' });
    expect(updateEqId).toHaveBeenCalledWith('id', REQUEST_ID);
    expect(updateEqStatus).toHaveBeenCalledWith('status', 'pending');
    expect(revalidatePath).toHaveBeenCalledWith('/residence/change-requests');
    expect(revalidatePath).toHaveBeenCalledWith('/residence');
  });

  it('rejects a pending request and returns warning tone', async () => {
    vi.mocked(getActiveResidentUser).mockResolvedValue({ id: 'admin-1' } as never);
    vi.mocked(userHasPermission).mockResolvedValue(true);
    const { update } = mockSupabase({
      row: { id: REQUEST_ID, status: 'pending' },
      updated: { id: REQUEST_ID },
    });

    const result = await decideRoomChangeAction(buildForm(REQUEST_ID, 'reject'));
    expect(result).toEqual({
      ok: true,
      title: 'Request rejected',
      description: 'The resident can see the updated status.',
      tone: 'warning',
    });
    expect(update).toHaveBeenCalledWith({ status: 'rejected' });
  });

  it('fails safely when update is blocked by RLS or conflict', async () => {
    vi.mocked(getActiveResidentUser).mockResolvedValue({ id: 'admin-1' } as never);
    vi.mocked(userHasPermission).mockResolvedValue(true);
    mockSupabase({
      row: { id: REQUEST_ID, status: 'pending' },
      updated: null,
      updateError: { message: 'new row violates row-level security policy' },
    });

    const result = await decideRoomChangeAction(buildForm(REQUEST_ID, 'approve'));
    expect(result).toEqual({
      ok: false,
      title: 'Could not update request',
      description: 'Please refresh and try again.',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
