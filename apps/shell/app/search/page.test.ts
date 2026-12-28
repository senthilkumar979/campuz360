import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class RedirectSignal extends Error {
  constructor(readonly url: string) {
    super(`REDIRECT:${url}`);
  }
}

const mocks = vi.hoisted(() => ({
  hasSupabaseEnv: vi.fn(),
  requireActiveUser: vi.fn(),
  getUserPermissions: vi.fn(),
  createClient: vi.fn(),
  getUnreadNotificationCount: vi.fn(),
  searchPermittedModules: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new RedirectSignal(url);
  }),
}));

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@campuz360/auth/server', () => ({
  hasSupabaseEnv: mocks.hasSupabaseEnv,
  requireActiveUser: mocks.requireActiveUser,
  getUserPermissions: mocks.getUserPermissions,
  createClient: mocks.createClient,
}));
vi.mock('../../lib/unread-notifications', () => ({
  getUnreadNotificationCount: mocks.getUnreadNotificationCount,
  getRecentNotifications: vi.fn().mockResolvedValue([]),
}));
vi.mock('../../lib/search', async () => {
  const actual = await vi.importActual<typeof import('../../lib/search')>('../../lib/search');
  return {
    ...actual,
    searchPermittedModules: mocks.searchPermittedModules,
  };
});

import SearchPage from './page';

function stringifyTree(node: unknown): string {
  return JSON.stringify(node, (_key, value) => (typeof value === 'function' ? '[fn]' : value));
}

describe('/search page auth and permission gating', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('React', React);
    delete process.env.NEXT_PUBLIC_SITE_URL;
    mocks.hasSupabaseEnv.mockReturnValue(true);
    mocks.requireActiveUser.mockResolvedValue({ id: 'u1', email: 'student@campus.edu' });
    mocks.createClient.mockResolvedValue({});
    mocks.getUserPermissions.mockResolvedValue(['sphere.access', 'pulse.access']);
    mocks.getUnreadNotificationCount.mockResolvedValue(2);
    mocks.searchPermittedModules.mockResolvedValue({
      communities: [],
      events: [],
      canSearchSphere: true,
      canSearchPulse: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  });

  it('redirects signed-out visitors to local /nexus/login via shellUrl', async () => {
    mocks.requireActiveUser.mockRejectedValue(new RedirectSignal('http://localhost:3000/nexus/login'));
    await expect(SearchPage({ searchParams: Promise.resolve({ q: 'ai' }) })).rejects.toMatchObject({
      url: 'http://localhost:3000/nexus/login',
    });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('uses deployed NEXT_PUBLIC_SITE_URL for login redirect when Supabase is unconfigured', async () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://campus.example.edu/';
    mocks.hasSupabaseEnv.mockReturnValue(false);
    await expect(SearchPage({ searchParams: Promise.resolve({}) })).rejects.toMatchObject({
      url: 'https://campus.example.edu/nexus/login',
    });
    expect(mocks.requireActiveUser).not.toHaveBeenCalled();
  });

  it('blocks suspended users before reading permissions, unread counts, or search sources', async () => {
    mocks.requireActiveUser.mockRejectedValue(
      new RedirectSignal('http://localhost:3000/nexus/suspended'),
    );
    await expect(SearchPage({ searchParams: Promise.resolve({ q: 'ai' }) })).rejects.toMatchObject({
      url: 'http://localhost:3000/nexus/suspended',
    });
    expect(mocks.getUserPermissions).not.toHaveBeenCalled();
    expect(mocks.getUnreadNotificationCount).not.toHaveBeenCalled();
    expect(mocks.searchPermittedModules).not.toHaveBeenCalled();
  });

  it('renders Enter a search term for empty or whitespace queries', async () => {
    const rendered = await SearchPage({ searchParams: Promise.resolve({ q: '   ' }) });
    expect(stringifyTree(rendered)).toContain('Enter a search term');
  });

  it('renders only permitted sections without errors for unpermitted modules', async () => {
    mocks.getUserPermissions.mockResolvedValue(['sphere.access']);
    mocks.searchPermittedModules.mockResolvedValue({
      communities: [{ id: 'c1', name: 'Robotics' }],
      events: [],
      canSearchSphere: true,
      canSearchPulse: false,
    });
    const rendered = stringifyTree(
      await SearchPage({ searchParams: Promise.resolve({ q: 'Robotics' }) }),
    );
    expect(rendered).toContain('Robotics');
    expect(rendered).toContain('Communities');
    expect(rendered).not.toContain('Events');
    expect(rendered).not.toContain('No events');
  });
});
