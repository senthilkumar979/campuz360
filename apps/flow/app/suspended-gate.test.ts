import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireActiveUser: vi.fn(),
  getActiveUser: vi.fn(),
  createClient: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@campuz360/auth/server', () => ({
  requireActiveUser: mocks.requireActiveUser,
  getActiveUser: mocks.getActiveUser,
  createClient: mocks.createClient,
}));

import FlowHome from './page';
import { decideRequestAction, submitLeaveAction } from './actions';

function makeForm(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(entries)) fd.set(key, value);
  return fd;
}

describe('Flow suspended-user enforcement (NEX-03)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects suspended users from FlowHome before querying flow_requests', async () => {
    mocks.requireActiveUser.mockRejectedValue(
      new Error('NEXT_REDIRECT:http://localhost:3000/nexus/suspended'),
    );

    await expect(FlowHome({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      'NEXT_REDIRECT:http://localhost:3000/nexus/suspended',
    );
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('blocks suspended users from invoking Flow Server Actions directly', async () => {
    mocks.getActiveUser.mockResolvedValue(null);

    await submitLeaveAction(
      makeForm({ dateFrom: '2026-12-28', dateTo: '2026-12-29', reason: 'Medical' }),
    );
    await decideRequestAction(makeForm({ requestId: 'req-1', decision: 'approve' }));

    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
