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
vi.mock('@/lib/inbox-preview', () => ({
  loadCampusInboxPreview: mocks.loadCampusInboxPreview,
}));

import InboxPage from './page';

function stringifyTree(node: unknown): string {
  return JSON.stringify(node, (_key, value) => (typeof value === 'function' ? '[fn]' : value));
}

function makeInboxDbMock(
  listResult: { data: unknown[] | null; count: number | null; error?: unknown },
  unreadCount = 0,
) {
  const select = vi.fn();
  const eq = vi.fn();
  const order = vi.fn();
  const range = vi.fn();
  const from = vi.fn(() => ({
    select: (columns: string, opts?: { count?: string; head?: boolean }) => {
      if (opts?.head) {
        const unreadPayload = { count: unreadCount, error: null };
        const unreadChain = {
          eq: () => unreadChain,
          then: (resolve: (value: typeof unreadPayload) => unknown) => Promise.resolve(resolve(unreadPayload)),
        };
        return unreadChain;
      }
      select(columns, opts);
      const listPayload = { data: listResult.data, count: listResult.count, error: listResult.error ?? null };
      const listChain = {
        eq: (...args: unknown[]) => {
          eq(...args);
          return listChain;
        },
        order: (...args: unknown[]) => {
          order(...args);
          return listChain;
        },
        range: (...args: unknown[]) => {
          range(...args);
          return listChain;
        },
        then: (resolve: (value: typeof listPayload) => unknown) => Promise.resolve(resolve(listPayload)),
      };
      return listChain;
    },
  }));
  return { from, select, eq, order, range };
}

describe('InboxPage pagination (CON-04)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('React', React);
    mocks.getUser.mockResolvedValue({ id: 'u1' });
    mocks.getUserPermissions.mockResolvedValue(['connect.access']);
    mocks.loadCampusInboxPreview.mockResolvedValue({ unreadCount: 0, notifications: [], signedIn: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('redirects unauthenticated users to login without querying Supabase', async () => {
    mocks.getUser.mockResolvedValue(null);
    await expect(InboxPage({ searchParams: Promise.resolve({}) })).rejects.toMatchObject({
      url: 'http://localhost:3000/nexus/login',
    });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('pages inbox rows beyond 20 with user scope, filters, exact count, and id tie-breaker', async () => {
    const rows = Array.from({ length: 5 }, (_, i) => ({
      id: `n-${i + 21}`,
      title: `Alert ${i + 21}`,
      message: `Message ${i + 21}`,
      link: '/connect',
      category: 'workflow',
      is_read: false,
      created_at: '2026-12-01T10:00:00.000Z',
    }));
    const db = makeInboxDbMock({ data: rows, count: 25 }, 25);
    mocks.createClient.mockResolvedValue({ from: db.from });

    const rendered = stringifyTree(
      await InboxPage({
        searchParams: Promise.resolve({ page: '3', pageSize: '10', status: 'unread', category: 'workflow' }),
      }),
    );
    expect(db.select).toHaveBeenCalledWith('*', { count: 'exact' });
    expect(db.eq).toHaveBeenCalledWith('user_id', 'u1');
    expect(db.eq).toHaveBeenCalledWith('is_read', false);
    expect(db.eq).toHaveBeenCalledWith('category', 'workflow');
    expect(db.order).toHaveBeenNthCalledWith(1, 'created_at', { ascending: false });
    expect(db.order).toHaveBeenNthCalledWith(2, 'id', { ascending: false });
    expect(db.range).toHaveBeenCalledWith(20, 29);
    expect(rendered).toContain('Alert 21');
    expect(rendered).toContain('Alert 25');
  });

  it('redirects out-of-range page to last valid page while preserving filters', async () => {
    const db = makeInboxDbMock({ data: [], count: 25 }, 25);
    mocks.createClient.mockResolvedValue({ from: db.from });

    await expect(
      InboxPage({ searchParams: Promise.resolve({ page: '9', pageSize: '10', status: 'read' }) }),
    ).rejects.toMatchObject({ url: '/notifications?status=read&page=3' });
  });

  it('preserves Inbox zero and filtered empty states', async () => {
    const db = makeInboxDbMock({ data: [], count: 0 }, 0);
    mocks.createClient.mockResolvedValue({ from: db.from });

    const emptyAll = stringifyTree(await InboxPage({ searchParams: Promise.resolve({}) }));
    expect(emptyAll).toContain('Inbox zero');

    const emptyFiltered = stringifyTree(
      await InboxPage({ searchParams: Promise.resolve({ status: 'unread' }) }),
    );
    expect(emptyFiltered).toContain('No matching notices');
  });

  it('renders an error state instead of Inbox zero when the query fails', async () => {
    const db = makeInboxDbMock({ data: null, count: null, error: { message: 'timeout' } }, 0);
    mocks.createClient.mockResolvedValue({ from: db.from });

    const rendered = stringifyTree(await InboxPage({ searchParams: Promise.resolve({ page: '4' }) }));
    expect(rendered).toContain('Could not load notifications');
    expect(rendered).not.toContain('Inbox zero');
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
