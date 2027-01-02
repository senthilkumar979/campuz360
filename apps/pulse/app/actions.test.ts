import { beforeEach, describe, expect, it, vi } from 'vitest';
import { END_BEFORE_START_MESSAGE } from '../lib/event-validation';

const getUserMock = vi.fn();
const userHasPermissionMock = vi.fn();
const createClientMock = vi.fn();
const revalidatePathMock = vi.fn();

vi.mock('@campuz360/auth/server', () => ({
  getUser: () => getUserMock(),
  userHasPermission: (...args: unknown[]) => userHasPermissionMock(...args),
  createClient: () => createClientMock(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

import { cancelRegistrationAction, createEventAction, registerAction } from './actions';

function makeEventForm(overrides: Record<string, string> = {}) {
  const formData = new FormData();
  const values: Record<string, string> = {
    title: 'Robotics Workshop',
    description: 'Hands-on robotics build session.',
    location: 'Lab 2',
    capacity: '25',
    startsAt: '2027-02-01T10:00',
    endsAt: '2027-02-01T12:00',
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) {
    formData.set(key, value);
  }
  return formData;
}

function makeRegisterForm(eventId = '11111111-1111-4111-8111-111111111111') {
  const formData = new FormData();
  formData.set('eventId', eventId);
  return formData;
}

describe('createEventAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests', async () => {
    getUserMock.mockResolvedValue(null);
    const result = await createEventAction(makeEventForm());
    expect(result).toEqual({ ok: false, title: 'Sign in required' });
    expect(userHasPermissionMock).not.toHaveBeenCalled();
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('checks strictly pulse.organize and denies users without it', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    userHasPermissionMock.mockResolvedValue(false);
    const result = await createEventAction(makeEventForm());
    expect(result).toEqual({
      ok: false,
      title: 'Permission denied',
      description: 'You need pulse.organize permission to create events.',
    });
    expect(userHasPermissionMock).toHaveBeenCalledTimes(1);
    expect(userHasPermissionMock).toHaveBeenCalledWith('user-1', 'pulse.organize');
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('rejects end time before start time without inserting', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    userHasPermissionMock.mockResolvedValue(true);
    const result = await createEventAction(
      makeEventForm({ startsAt: '2027-02-01T15:00', endsAt: '2027-02-01T13:00' }),
    );
    expect(result).toEqual({
      ok: false,
      title: 'Could not create event',
      description: END_BEFORE_START_MESSAGE,
    });
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('maps RLS 42501 error to Permission denied', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    userHasPermissionMock.mockResolvedValue(true);
    const insertMock = vi.fn().mockResolvedValue({ error: { code: '42501' } });
    createClientMock.mockResolvedValue({
      from: vi.fn(() => ({ insert: insertMock })),
    });
    const result = await createEventAction(makeEventForm());
    expect(result).toEqual({
      ok: false,
      title: 'Permission denied',
      description: 'You need pulse.organize permission to create events.',
    });
    expect(insertMock).toHaveBeenCalledTimes(1);
  });

  it('creates an event when authorized and schedule is valid', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    userHasPermissionMock.mockResolvedValue(true);
    const insertMock = vi.fn().mockResolvedValue({ error: null });
    createClientMock.mockResolvedValue({
      from: vi.fn(() => ({ insert: insertMock })),
    });
    const result = await createEventAction(makeEventForm());
    expect(result).toEqual({
      ok: true,
      title: 'Event created',
      description: 'Robotics Workshop',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/pulse');
  });
});

describe('registerAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function setupRegisterSupabase({
    event = { id: '11111111-1111-4111-8111-111111111111', title: 'Robotics Workshop', capacity: 10 },
    registeredCount = 1,
    countError = null as unknown,
    upsertResult = { data: { id: 'reg-1' }, error: null } as { data: { id: string } | null; error: { code: string } | null },
    existingReg = { status: 'registered' } as { status: string } | null,
  } = {}) {
    const maybeSingleMock = vi.fn().mockResolvedValue(upsertResult);
    const selectAfterUpsertMock = vi.fn(() => ({ maybeSingle: maybeSingleMock }));
    const upsertMock = vi.fn(() => ({ select: selectAfterUpsertMock }));
    const existingMaybeSingleMock = vi.fn().mockResolvedValue({ data: existingReg, error: null });
    const selectExistingMock = vi.fn(() => ({
      eq: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: existingMaybeSingleMock })) })),
    }));
    const rpcMock = vi.fn((fn: string) => {
      if (fn === 'pulse_registered_counts') {
        return Promise.resolve(
          countError
            ? { data: null, error: countError }
            : { data: [{ event_id: event.id, registered_count: registeredCount }], error: null },
        );
      }
      return Promise.resolve({ error: null });
    });
    const fromMock = vi.fn((table: string) => {
      if (table === 'pulse_events') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({ single: vi.fn().mockResolvedValue({ data: event }) })),
          })),
        };
      }
      return { upsert: upsertMock, select: selectExistingMock };
    });
    createClientMock.mockResolvedValue({ from: fromMock, rpc: rpcMock });
    return { upsertMock, rpcMock };
  }

  it('returns Already registered on duplicate upsert without overwriting or notifying', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    const { upsertMock, rpcMock } = setupRegisterSupabase({
      upsertResult: { data: null, error: null },
      existingReg: { status: 'registered' },
    });
    const result = await registerAction(makeRegisterForm());
    expect(result).toEqual({
      ok: false,
      title: 'Already registered',
      description: 'You are already registered for this event.',
    });
    expect(upsertMock).toHaveBeenCalledWith(
      { event_id: '11111111-1111-4111-8111-111111111111', user_id: 'user-1', status: 'registered' },
      { onConflict: 'event_id,user_id', ignoreDuplicates: true },
    );
    expect(rpcMock).not.toHaveBeenCalledWith('create_notification', expect.anything());
  });

  it('returns Cannot re-register when previous registration was cancelled', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    const { rpcMock } = setupRegisterSupabase({
      upsertResult: { data: null, error: null },
      existingReg: { status: 'cancelled' },
    });
    const result = await registerAction(makeRegisterForm());
    expect(result).toEqual({
      ok: false,
      title: 'Cannot re-register',
      description: 'Your previous registration was cancelled. Re-registration is not allowed for this event.',
    });
    expect(rpcMock).not.toHaveBeenCalledWith('create_notification', expect.anything());
  });

  it('returns Already registered when Postgres returns 23505', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    const { rpcMock } = setupRegisterSupabase({
      upsertResult: { data: null, error: { code: '23505' } },
    });
    const result = await registerAction(makeRegisterForm());
    expect(result).toEqual({
      ok: false,
      title: 'Already registered',
      description: 'You are already registered for this event.',
    });
    expect(rpcMock).not.toHaveBeenCalledWith('create_notification', expect.anything());
  });

  it('fails closed when server-side registered count lookup errors', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    const { upsertMock, rpcMock } = setupRegisterSupabase({
      countError: { code: 'XX000', message: 'boom' },
    });
    const result = await registerAction(makeRegisterForm());
    expect(result).toEqual({
      ok: false,
      title: 'Could not register',
      description: 'Please try again in a moment.',
    });
    expect(upsertMock).not.toHaveBeenCalled();
    expect(rpcMock).not.toHaveBeenCalledWith('create_notification', expect.anything());
  });

  it('registers a new attendee using server-side pulse_registered_counts', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    const { rpcMock } = setupRegisterSupabase();
    const result = await registerAction(makeRegisterForm());
    expect(rpcMock).toHaveBeenCalledWith('pulse_registered_counts', {
      p_event_ids: ['11111111-1111-4111-8111-111111111111'],
    });
    expect(result).toEqual({
      ok: true,
      title: 'You are registered',
      description: 'Robotics Workshop',
    });
    expect(rpcMock).toHaveBeenCalledWith('create_notification', expect.anything());
    expect(revalidatePathMock).toHaveBeenCalledWith('/pulse');
  });

  it('waitlists when event is at capacity according to pulse_registered_counts', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    const { upsertMock, rpcMock } = setupRegisterSupabase({
      event: { id: '11111111-1111-4111-8111-111111111111', title: 'Robotics Workshop', capacity: 1 },
      registeredCount: 1,
    });
    const result = await registerAction(makeRegisterForm());
    expect(rpcMock).toHaveBeenCalledWith('pulse_registered_counts', {
      p_event_ids: ['11111111-1111-4111-8111-111111111111'],
    });
    expect(upsertMock).toHaveBeenCalledWith(
      { event_id: '11111111-1111-4111-8111-111111111111', user_id: 'user-1', status: 'waitlisted' },
      { onConflict: 'event_id,user_id', ignoreDuplicates: true },
    );
    expect(result).toEqual({
      ok: true,
      title: 'Waitlisted',
      description: 'Robotics Workshop is full. You are on the waiting list.',
      tone: 'warning',
    });
  });
});

describe('cancelRegistrationAction', () => {
  const EVENT_ID = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests without calling Supabase', async () => {
    getUserMock.mockResolvedValue(null);
    const result = await cancelRegistrationAction(makeRegisterForm(EVENT_ID));
    expect(result).toEqual({ ok: false, title: 'Sign in required' });
    expect(createClientMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('rejects missing or invalid event IDs before calling Supabase', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    expect(await cancelRegistrationAction(new FormData())).toEqual({
      ok: false,
      title: 'Could not cancel registration',
      description: 'Invalid event.',
    });
    expect(await cancelRegistrationAction(makeRegisterForm('not-a-uuid'))).toEqual({
      ok: false,
      title: 'Could not cancel registration',
      description: 'Invalid event.',
    });
    expect(createClientMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('calls pulse_cancel_registration with only eventId, ignores forged fields, and hides promotion details', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    const rpcMock = vi.fn().mockResolvedValue({
      data: { eventId: EVENT_ID, cancelled: true, previousStatus: 'registered', promoted: true },
      error: null,
    });
    createClientMock.mockResolvedValue({ rpc: rpcMock });

    const formData = makeRegisterForm(EVENT_ID);
    formData.set('userId', 'forged-user');
    formData.set('registrationId', 'forged-reg');
    formData.set('promotedUserId', 'forged-promoted');

    const result = await cancelRegistrationAction(formData);

    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(rpcMock).toHaveBeenCalledWith('pulse_cancel_registration', { p_event_id: EVENT_ID });
    expect(result).toEqual({
      ok: true,
      title: 'Registration cancelled',
      tone: 'info',
      description: 'Your registration has been cancelled successfully. Re-registration is not allowed for this event.',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/pulse');
    expect(revalidatePathMock).toHaveBeenCalledWith(`/pulse/events/${EVENT_ID}`);
  });

  it('handles idempotent duplicate cancellations cleanly', async () => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    const rpcMock = vi.fn().mockResolvedValue({
      data: { eventId: EVENT_ID, cancelled: false, previousStatus: 'cancelled', promoted: false },
      error: null,
    });
    createClientMock.mockResolvedValue({ rpc: rpcMock });

    const result = await cancelRegistrationAction(makeRegisterForm(EVENT_ID));

    expect(result).toEqual({
      ok: true,
      title: 'Registration already cancelled',
      tone: 'info',
      description: 'No further changes were needed.',
    });
    expect(revalidatePathMock).toHaveBeenCalledWith('/pulse');
    expect(revalidatePathMock).toHaveBeenCalledWith(`/pulse/events/${EVENT_ID}`);
  });

  it.each([
    {
      code: '42501',
      expected: {
        ok: false,
        title: 'Not allowed',
        description: 'You do not have permission to cancel this registration.',
      },
    },
    {
      code: 'P0002',
      expected: {
        ok: false,
        title: 'Registration not found',
        description: 'You are not registered for this event.',
      },
    },
    {
      code: 'P0001',
      expected: {
        ok: false,
        title: 'Cannot cancel registration',
        description: 'Attended registrations cannot be cancelled.',
      },
    },
    {
      code: 'XX000',
      expected: {
        ok: false,
        title: 'Could not cancel registration',
        description: 'Please try again in a moment.',
      },
    },
  ])('maps RPC error $code to a safe message without revalidating', async ({ code, expected }) => {
    getUserMock.mockResolvedValue({ id: 'user-1' });
    const rpcMock = vi.fn().mockResolvedValue({
      data: null,
      error: { code, message: 'raw database error detail' },
    });
    createClientMock.mockResolvedValue({ rpc: rpcMock });

    const result = await cancelRegistrationAction(makeRegisterForm(EVENT_ID));

    expect(result).toEqual(expected);
    expect(JSON.stringify(result)).not.toContain('raw database error detail');
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});
