import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  getAuthUser: vi.fn(),
  maybeSingle: vi.fn(),
  createServerClient: vi.fn(),
  cookies: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: mocks.redirect,
}));

vi.mock('next/headers', () => ({
  cookies: mocks.cookies,
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: mocks.createServerClient,
}));

import { getActiveUser, isUserActive, requireActiveUser } from '@campuz360/auth/server';

const user = { id: 'user-1', email: 'student@campus.edu' };

describe('Shared @campuz360/auth active-user helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.NEXT_PUBLIC_SITE_URL;
    mocks.cookies.mockResolvedValue({ getAll: () => [], set: vi.fn() });
    mocks.getAuthUser.mockResolvedValue({ data: { user }, error: null });
    mocks.maybeSingle.mockResolvedValue({ data: { is_active: true }, error: null });
    mocks.createServerClient.mockReturnValue({
      auth: { getUser: mocks.getAuthUser },
      from: () => ({
        select: () => ({
          eq: () => ({ maybeSingle: mocks.maybeSingle }),
        }),
      }),
    });
  });

  it('allows active users through isUserActive, requireActiveUser, and getActiveUser', async () => {
    await expect(isUserActive(user.id)).resolves.toBe(true);
    await expect(requireActiveUser()).resolves.toEqual(user);
    await expect(getActiveUser()).resolves.toEqual(user);
  });

  it('redirects suspended users to /nexus/suspended and returns null in getActiveUser', async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { is_active: false }, error: null });

    await expect(isUserActive(user.id)).resolves.toBe(false);
    await expect(requireActiveUser()).rejects.toThrow(
      'NEXT_REDIRECT:http://localhost:3000/nexus/suspended',
    );
    await expect(getActiveUser()).resolves.toBeNull();
  });

  it('redirects signed-out users to /nexus/login and returns null in getActiveUser', async () => {
    mocks.getAuthUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(requireActiveUser()).rejects.toThrow(
      'NEXT_REDIRECT:http://localhost:3000/nexus/login',
    );
    await expect(getActiveUser()).resolves.toBeNull();
    expect(mocks.maybeSingle).not.toHaveBeenCalled();
  });

  it('fails closed when profile row is missing or query returns an error', async () => {
    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(isUserActive(user.id)).resolves.toBe(false);

    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'db down' } });
    await expect(requireActiveUser()).rejects.toThrow(
      'NEXT_REDIRECT:http://localhost:3000/nexus/suspended',
    );

    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'db down' } });
    await expect(getActiveUser()).resolves.toBeNull();
  });
});
