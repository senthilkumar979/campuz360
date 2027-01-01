import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getActiveUser: vi.fn(),
  getUserPermissions: vi.fn(),
  createClient: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('@campuz360/auth/server', () => ({
  getUser: mocks.getActiveUser,
  getActiveUser: mocks.getActiveUser,
  getUserPermissions: mocks.getUserPermissions,
  createClient: mocks.createClient,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));

import { markAllReadAction, publishAnnouncementAction, savePrefsAction } from './actions';

function makeForm(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe('publishAnnouncementAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getActiveUser.mockResolvedValue({ id: 'user-1' });
    mocks.getUserPermissions.mockResolvedValue(['connect.announce']);
  });

  it('rejects unauthenticated or suspended users before database access', async () => {
    mocks.getActiveUser.mockResolvedValue(null);
    const result = await publishAnnouncementAction(makeForm({ title: 'Notice', content: 'Hello world' }));
    expect(result).toMatchObject({ ok: false, title: 'Sign in required' });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('rejects users without connect.announce or connect.admin before database access', async () => {
    mocks.getUserPermissions.mockResolvedValue(['connect.access']);
    const result = await publishAnnouncementAction(makeForm({ title: 'Notice', content: 'Hello world' }));
    expect(result).toMatchObject({ ok: false, title: 'Permission denied' });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('rejects invalid announcement input before database access', async () => {
    const result = await publishAnnouncementAction(makeForm({ title: '  ', content: '<p> </p>' }));
    expect(result).toMatchObject({ ok: false, title: 'Could not publish' });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('surfaces RLS 42501 permission failures clearly', async () => {
    const insert = vi.fn().mockResolvedValue({ error: { code: '42501' } });
    mocks.createClient.mockResolvedValue({ from: () => ({ insert }) });

    const result = await publishAnnouncementAction(
      makeForm({ title: 'Campus Update', content: 'Important notice for all.' }),
    );
    expect(result).toEqual({
      ok: false,
      title: 'Permission denied',
      description: 'You do not have permission to publish announcements.',
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('inserts with server author_id, notifies active users, and revalidates /connect', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const limit = vi.fn().mockResolvedValue({ data: [{ id: 'p-1' }] });
    const rpc = vi.fn().mockResolvedValue({ data: 'n-1' });
    mocks.createClient.mockResolvedValue({
      from: (table: string) =>
        table === 'connect_announcements'
          ? { insert }
          : { select: () => ({ eq: () => ({ limit }) }) },
      rpc,
    });

    const result = await publishAnnouncementAction(
      makeForm({
        title: '  Townhall  ',
        content: '<p>Friday at 4pm.</p>',
        audience: 'all',
        authorId: 'spoofed-id',
      }),
    );
    expect(insert).toHaveBeenCalledWith({
      author_id: 'user-1',
      title: 'Townhall',
      content: '<p>Friday at 4pm.</p>',
      audience: 'all',
    });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/connect');
    expect(result).toMatchObject({ ok: true, title: 'Announcement published' });
  });
});

describe('savePrefsAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getActiveUser.mockResolvedValue({ id: 'user-1' });
  });

  it('rejects unauthenticated or suspended users before database access', async () => {
    mocks.getActiveUser.mockResolvedValue(null);
    const result = await savePrefsAction(makeForm({ email_workflow: 'on' }));
    expect(result).toMatchObject({ ok: false, title: 'Sign in required' });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('surfaces RLS 42501 and generic failures clearly', async () => {
    const upsert = vi
      .fn()
      .mockResolvedValueOnce({ error: { code: '42501' } })
      .mockResolvedValueOnce({ error: { code: '08006' } });
    mocks.createClient.mockResolvedValue({ from: () => ({ upsert }) });

    expect(await savePrefsAction(makeForm({}))).toMatchObject({ ok: false, title: 'Permission denied' });
    expect(await savePrefsAction(makeForm({}))).toMatchObject({ ok: false, title: 'Could not save preferences' });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('upserts with server user_id, ignores spoofed ids, uses onConflict user_id, and revalidates', async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    mocks.createClient.mockResolvedValue({ from: () => ({ upsert }) });

    const result = await savePrefsAction(
      makeForm({
        user_id: 'victim-999',
        userId: 'spoofed-id',
        email_workflow: 'on',
        email_announcements: 'on',
        email_events: 'on',
        inapp_workflow: 'on',
        inapp_events: 'on',
      }),
    );
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'user-1',
        email_workflow: true,
        email_announcements: true,
        email_events: true,
        inapp_workflow: true,
        inapp_announcements: false,
        inapp_events: true,
        updated_at: expect.any(String),
      }),
      { onConflict: 'user_id' },
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/connect/settings');
    expect(result).toMatchObject({ ok: true, title: 'Preferences saved' });
  });
});

describe('markAllReadAction', () => {
  const USER_ID = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates only the signed-in user unread notifications', async () => {
    const unreadRows = [{ id: 'notif-1' }, { id: 'notif-2' }];
    const selectEqIsRead = vi.fn().mockResolvedValue({ data: unreadRows, error: null });
    const selectEqUserId = vi.fn().mockReturnValue({ eq: selectEqIsRead });
    const select = vi.fn().mockReturnValue({ eq: selectEqUserId });

    const updateEqIsRead = vi.fn().mockResolvedValue({ error: null });
    const updateEqUserId = vi.fn().mockReturnValue({ eq: updateEqIsRead });
    const update = vi.fn().mockReturnValue({ eq: updateEqUserId });

    const from = vi.fn((table: string) => {
      if (table === 'connect_notifications') {
        return { select, update };
      }
      throw new Error(`Unexpected table access: ${table}`);
    });

    mocks.getActiveUser.mockResolvedValue({ id: USER_ID });
    mocks.createClient.mockResolvedValue({ from });

    const result = await markAllReadAction();

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.undoIds).toEqual(['notif-1', 'notif-2']);
    }
    expect(from).toHaveBeenCalledWith('connect_notifications');
    expect(select).toHaveBeenCalledWith('id');
    expect(selectEqUserId).toHaveBeenCalledWith('user_id', USER_ID);
    expect(selectEqIsRead).toHaveBeenCalledWith('is_read', false);
    expect(update).toHaveBeenCalledWith({ is_read: true });
    expect(updateEqUserId).toHaveBeenCalledWith('user_id', USER_ID);
    expect(updateEqIsRead).toHaveBeenCalledWith('is_read', false);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/connect/notifications');
  });

  it('rejects signed-out users without updating any database rows', async () => {
    mocks.getActiveUser.mockResolvedValue(null);

    const result = await markAllReadAction();

    expect(result).toEqual({
      ok: false,
      title: 'Sign in required',
      description: undefined,
    });
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
