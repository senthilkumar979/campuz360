import { expect, vi } from 'vitest';
import { todayIsoDate } from '../lib/action-feedback';

const mocks = vi.hoisted(() => ({
  getFlowActiveUser: vi.fn(),
  userHasPermission: vi.fn(),
  createClient: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((location: string) => {
    throw Object.assign(new Error('redirect'), { location });
  }),
}));

export function getMocks() {
  return mocks;
}

vi.mock('@campuz360/auth/server', () => ({
  getUser: vi.fn(),
  userHasPermission: mocks.userHasPermission,
  createClient: mocks.createClient,
}));
vi.mock('../lib/flow-actions/active-user', () => ({
  getFlowActiveUser: mocks.getFlowActiveUser,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

export function resetActionMocks() {
  vi.clearAllMocks();
  mocks.getFlowActiveUser.mockResolvedValue({ id: 'student-1' });
  mocks.userHasPermission.mockResolvedValue(true);
}

export function formData(values: Record<string, string>) {
  const form = new FormData();
  form.set('leaveType', 'casual');
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  return form;
}

export function nextCalendarDate(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return todayIsoDate(date);
}

export async function expectRedirect(action: Promise<void>, location: string) {
  await expect(action).rejects.toMatchObject({ location });
}

export function makeSubmitDatabase(
  insertResult: { data: { id: string } | null; error: { code: string; message?: string } | null } = {
    data: { id: 'request-1' },
    error: null,
  },
  eventResult: { error: { code: string; message?: string } | null } = { error: null },
) {
  const requestBuilder = {
    insert: vi.fn(),
    select: vi.fn(),
    single: vi.fn().mockResolvedValue(insertResult),
  };
  requestBuilder.insert.mockReturnValue(requestBuilder);
  requestBuilder.select.mockReturnValue(requestBuilder);
  const eventInsert = vi.fn().mockResolvedValue(eventResult);
  mocks.createClient.mockResolvedValue({
    from: vi.fn((table: string) =>
      table === 'flow_requests' ? requestBuilder : { insert: eventInsert },
    ),
    rpc: vi.fn().mockResolvedValue({ error: null }),
  });
  return { requestBuilder, eventInsert };
}

export function makeDecisionDatabase(
  request: { id: string; requester_id: string; status: string; current_stage: string },
  updateResult: { data: { id: string } | null; error: { code: string; message?: string } | null } = {
    data: { id: request.id },
    error: null,
  },
) {
  const requestBuilder = {
    select: vi.fn(),
    update: vi.fn(),
    eq: vi.fn(),
    single: vi.fn()
      .mockResolvedValueOnce({ data: request, error: null })
      .mockResolvedValueOnce(updateResult),
  };
  requestBuilder.select.mockReturnValue(requestBuilder);
  requestBuilder.update.mockReturnValue(requestBuilder);
  requestBuilder.eq.mockReturnValue(requestBuilder);
  const eventInsert = vi.fn().mockResolvedValue({ error: null });
  mocks.createClient.mockResolvedValue({
    from: vi.fn((table: string) =>
      table === 'flow_requests' ? requestBuilder : { insert: eventInsert },
    ),
    rpc: vi.fn().mockResolvedValue({ error: null }),
  });
  return { requestBuilder, eventInsert };
}
