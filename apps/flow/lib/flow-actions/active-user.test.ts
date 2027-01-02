import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  createClient: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock('@campuz360/auth/server', () => ({
  getUser: mocks.getUser,
  createClient: mocks.createClient,
}));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

import { getFlowActiveUser, requireFlowActiveUser } from './active-user';

const user = { id: 'student-1' };

function setProfileResult(result: {
  data: { is_active: boolean } | null;
  error: { message: string } | null;
}) {
  const maybeSingle = vi.fn().mockResolvedValue(result);
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  mocks.createClient.mockResolvedValue({
    from: vi.fn().mockReturnValue({ select }),
  });
}

describe('Flow active-user guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue(user);
    setProfileResult({ data: { is_active: true }, error: null });
  });

  it('allows active users in pages and actions', async () => {
    await expect(getFlowActiveUser()).resolves.toEqual(user);
    await expect(requireFlowActiveUser()).resolves.toEqual(user);
  });

  it('returns null to actions and redirects pages for suspended users', async () => {
    setProfileResult({ data: { is_active: false }, error: null });

    await expect(getFlowActiveUser()).resolves.toBeNull();
    await expect(requireFlowActiveUser()).rejects.toThrow(/nexus\/suspended/);
  });

  it('redirects signed-out users and avoids a profile query', async () => {
    mocks.getUser.mockResolvedValue(null);

    await expect(getFlowActiveUser()).resolves.toBeNull();
    await expect(requireFlowActiveUser()).rejects.toThrow(/nexus\/login/);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
});
