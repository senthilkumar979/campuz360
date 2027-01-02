import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class RedirectSignal extends Error {
  constructor(readonly url: string) {
    super(`REDIRECT:${url}`);
  }
}

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new RedirectSignal(url);
  }),
  getUser: vi.fn(),
  getUserPermissions: vi.fn(),
  createClient: vi.fn(),
  loadCampusInboxPreview: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@campuz360/auth/server', () => ({
  getUser: mocks.getUser,
  getUserPermissions: mocks.getUserPermissions,
  createClient: mocks.createClient,
}));
vi.mock('../lib/inbox-preview', () => ({
  loadCampusInboxPreview: mocks.loadCampusInboxPreview,
}));

import ConnectHome from './page';

function stringifyTree(node: unknown): string {
  return JSON.stringify(node, (_key, value) => (typeof value === 'function' ? '[fn]' : value));
}

function makeQueryMock(result: { data: unknown[] | null; count: number | null; error?: unknown }) {
  const select = vi.fn();
  const order = vi.fn();
  const range = vi.fn();
  const or = vi.fn();
  const payload = { data: result.data, count: result.count, error: result.error ?? null };
  const chain = {
    select: (...args: unknown[]) => {
      select(...args);
      return chain;
    },
    order: (...args: unknown[]) => {
      order(...args);
      return chain;
    },
    range: (...args: unknown[]) => {
      range(...args);
      return chain;
    },
    or: (...args: unknown[]) => {
      or(...args);
      return chain;
    },
    then: (resolve: (value: typeof payload) => unknown) => Promise.resolve(resolve(payload)),
  };
  return {
    from: vi.fn(() => chain),
    select,
    order,
    range,
    or,
  };
}

describe('ConnectHome announcements pagination (CON-04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('React', React);
    mocks.getUser.mockResolvedValue({ id: 'u1' });
    mocks.getUserPermissions.mockResolvedValue(['connect.access', 'flow.leave.submit']);
    mocks.loadCampusInboxPreview.mockResolvedValue({ unreadCount: 0, notifications: [], signedIn: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('redirects unauthenticated users to login without querying Supabase', async () => {
    mocks.getUser.mockResolvedValue(null);
    await expect(ConnectHome({ searchParams: Promise.resolve({}) })).rejects.toMatchObject({
      url: 'http://localhost:3000/nexus/login',
    });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('loads announcements beyond 20 using range, exact count, and id tie-breaker', async () => {
    const olderRows = Array.from({ length: 5 }, (_, i) => ({
      id: `a-${i + 21}`,
      title: `Notice ${i + 21}`,
      content: `<p>Body ${i + 21}</p>`,
      audience: 'all',
      published_at: '2026-12-01T10:00:00.000Z',
    }));
    const db = makeQueryMock({ data: olderRows, count: 25 });
    mocks.createClient.mockResolvedValue({ from: db.from });

    const rendered = stringifyTree(
      await ConnectHome({ searchParams: Promise.resolve({ page: '3', pageSize: '10' }) }),
    );
    expect(db.select).toHaveBeenCalledWith('*', { count: 'exact' });
    expect(db.order).toHaveBeenNthCalledWith(1, 'published_at', { ascending: false });
    expect(db.order).toHaveBeenNthCalledWith(2, 'id', { ascending: false });
    expect(db.range).toHaveBeenCalledWith(20, 29);
    expect(db.or).toHaveBeenCalledWith('audience.in.(all,students),author_id.eq.u1');
    expect(rendered).toContain('Notice 21');
    expect(rendered).toContain('Notice 25');
  });

  it('redirects out-of-range page relative to basePath without duplicating /connect', async () => {
    const db = makeQueryMock({ data: [], count: 25 });
    mocks.createClient.mockResolvedValue({ from: db.from });

    await expect(
      ConnectHome({ searchParams: Promise.resolve({ page: '99', pageSize: '10' }) }),
    ).rejects.toMatchObject({ url: '/?page=3&sort=published_at&dir=desc' });
  });

  it('skips audience filter for connect.admin and renders empty state when zero rows exist', async () => {
    mocks.getUserPermissions.mockResolvedValue(['connect.admin']);
    const db = makeQueryMock({ data: [], count: 0 });
    mocks.createClient.mockResolvedValue({ from: db.from });

    const rendered = stringifyTree(await ConnectHome({ searchParams: Promise.resolve({}) }));
    expect(db.or).not.toHaveBeenCalled();
    expect(rendered).toContain('No announcements yet');
  });

  it('renders an error state instead of empty state when the query fails', async () => {
    const db = makeQueryMock({ data: null, count: null, error: { message: 'db down' } });
    mocks.createClient.mockResolvedValue({ from: db.from });

    const rendered = stringifyTree(await ConnectHome({ searchParams: Promise.resolve({ page: '5' }) }));
    expect(rendered).toContain('Could not load announcements');
    expect(rendered).not.toContain('No announcements yet');
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
