import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireFlowActiveUser: vi.fn(),
  getFlowActiveUser: vi.fn(),
  createClient: vi.fn(),
  getUserPermissions: vi.fn(),
  userHasPermission: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('../lib/flow-actions/active-user', () => ({
  requireFlowActiveUser: mocks.requireFlowActiveUser,
  getFlowActiveUser: mocks.getFlowActiveUser,
}));
vi.mock('@campuz360/auth/server', () => ({
  createClient: mocks.createClient,
  getUserPermissions: mocks.getUserPermissions,
  userHasPermission: mocks.userHasPermission,
}));

import FlowHome from './page';
import { decideLeaveAction, submitLeaveAction } from './actions';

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
    mocks.requireFlowActiveUser.mockRejectedValue(
      new Error('NEXT_REDIRECT:http://localhost:3000/nexus/suspended'),
    );

    await expect(FlowHome({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      'NEXT_REDIRECT:http://localhost:3000/nexus/suspended',
    );
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('blocks suspended users from invoking Flow Server Actions directly', async () => {
    mocks.getFlowActiveUser.mockResolvedValue(null);

    await expect(
      submitLeaveAction(makeForm({
        leaveType: 'casual',
        dateFrom: '2099-12-28',
        dateTo: '2099-12-29',
        reason: 'Valid future test reason',
      })),
    ).rejects.toThrow(/NEXT_REDIRECT/);
    await expect(
      decideLeaveAction(makeForm({ requestId: 'req-1', decision: 'approve' })),
    ).rejects.toThrow(/NEXT_REDIRECT/);

    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/flow');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/flow/tasks');
  });
});
