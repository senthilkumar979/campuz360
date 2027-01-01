import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import { createClient } from '@campuz360/auth/server';
import { reportMaintenanceAction } from '../actions';

const { mockGetUser, mockUserHasPermission } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockUserHasPermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('@campuz360/auth/server', () => ({
  createClient: vi.fn(),
  getUser: mockGetUser,
  getActiveUser: mockGetUser,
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
