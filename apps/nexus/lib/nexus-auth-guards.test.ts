import * as React from 'react';
import { isValidElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MODULES, type Permission } from '@campuz360/contracts';
import { expectRedirect, RedirectSignal, TEST_IDS } from '../app/admin/orgs/actions-test-utils';

vi.stubGlobal('React', React);

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  getUserPermissions: vi.fn(),
  userHasPermission: vi.fn(),
  createClient: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new RedirectSignal(url);
  }),
}));

vi.mock('@campuz360/auth/server', () => ({
  getUser: mocks.getUser,
  getUserPermissions: mocks.getUserPermissions,
  userHasPermission: mocks.userHasPermission,
  createClient: mocks.createClient,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@campuz360/ui', () => ({
  Badge: ({ children }: { children?: ReactNode }) => children ?? null,
  Button: ({ children }: { children?: ReactNode }) => children ?? null,
  Card: ({ children }: { children?: ReactNode }) => children ?? null,
  EmptyState: ({ title }: { title?: string }) => title ?? null,
  Input: () => null,
  Label: ({ children }: { children?: ReactNode }) => children ?? null,
  ModuleChrome: ({ nav, children }: { nav?: unknown; children?: ReactNode }) =>
    React.createElement('div', { nav } as Record<string, unknown>, children),
}));
vi.mock('../app/actions', () => ({ signOutAction: vi.fn() }));
vi.mock('../app/admin/orgs/actions', () => ({ createOrgAction: vi.fn() }));
vi.mock('../app/admin/orgs/auto-dismiss-banner', () => ({ AutoDismissBanner: () => null }));
vi.mock('../app/admin/orgs/org-tree-list', () => ({ OrgTreeList: () => null }));

import NexusHome from '../app/page';
import AuditPage from '../app/admin/audit/page';
import OrgsPage from '../app/admin/orgs/page';
import RolesPage from '../app/admin/roles/page';

function createSupabaseStub() {
  return {
    from: (table: string) => {
      if (table === 'roles') {
        return { select: () => Promise.resolve({ data: [{ id: 'r1', key: 'user', name: 'User', role_permissions: [] }] }) };
      }
      if (table === 'org_units') {
        return { select: () => ({ order: () => Promise.resolve({ data: [] }) }) };
      }
      if (table === 'audit_events') {
        return { select: () => ({ order: () => ({ limit: () => Promise.resolve({ data: [] }) }) }) };
      }
      return {
        select: () => ({
          eq: () => Promise.resolve({ count: 3 }),
          order: () => ({ limit: () => Promise.resolve({ data: [] }) }),
          in: () => Promise.resolve({ data: [] }),
        }),
      };
    },
  };
}

function collectHrefs(node: unknown, out: string[] = []): string[] {
  if (!node) return out;
  if (Array.isArray(node)) {
    for (const item of node) collectHrefs(item, out);
    return out;
  }
  if (isValidElement<{ href?: string; children?: ReactNode; nav?: Array<{ href: string }> }>(node)) {
    if (typeof node.props.href === 'string') out.push(node.props.href);
    if (Array.isArray(node.props.nav)) {
      for (const item of node.props.nav) out.push(item.href);
    }
    collectHrefs(node.props.children, out);
  }
  return out;
}

const expectPageRedirect = (promise: Promise<unknown>, expectedUrl: string) =>
  expectRedirect(promise.then(() => undefined), expectedUrl);

describe('Nexus authentication and admin authorization guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ id: TEST_IDS.user, email: 'test-user@example.invalid' });
    mocks.getUserPermissions.mockResolvedValue([] as Permission[]);
    mocks.userHasPermission.mockResolvedValue(false);
    mocks.createClient.mockResolvedValue(createSupabaseStub());
  });

  it('redirects signed-out users to /login from /nexus and all admin pages', async () => {
    mocks.getUser.mockResolvedValue(null);
    await expectPageRedirect(NexusHome(), '/login');
    await expectPageRedirect(RolesPage(), '/login');
    await expectPageRedirect(OrgsPage({ searchParams: Promise.resolve({}) }), '/login');
    await expectPageRedirect(AuditPage(), '/login');
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('blocks non-admin users from roles, orgs, and audit pages', async () => {
    mocks.userHasPermission.mockResolvedValue(false);
    await expectPageRedirect(RolesPage(), '/');
    await expectPageRedirect(OrgsPage({ searchParams: Promise.resolve({}) }), '/');
    await expectPageRedirect(AuditPage(), '/');
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('exposes no module links or admin nav when a suspended user has empty permissions', async () => {
    mocks.getUserPermissions.mockResolvedValue([]);
    const tree = await NexusHome();
    const hrefs = collectHrefs(tree);
    expect(hrefs).not.toContain('/nexus/admin/roles');
    expect(hrefs).not.toContain('/nexus/admin/orgs');
    expect(hrefs).not.toContain('/nexus/admin/audit');
    for (const mod of MODULES) expect(hrefs).not.toContain(mod.path);
  });

  it('shows admin nav and allows nexus.admin users to render roles, orgs, and audit pages', async () => {
    mocks.getUser.mockResolvedValue({ id: TEST_IDS.admin, email: 'test-admin@example.invalid' });
    mocks.getUserPermissions.mockResolvedValue(['nexus.access', 'nexus.admin', 'nexus.audit']);
    mocks.userHasPermission.mockImplementation(
      async (_userId: string, permission: Permission) => permission === 'nexus.admin' || permission === 'nexus.audit',
    );

    const homeHrefs = collectHrefs(await NexusHome());
    expect(homeHrefs).toEqual(
      expect.arrayContaining(['/nexus/admin/roles', '/nexus/admin/orgs', '/nexus/admin/audit']),
    );
    expect(isValidElement(await RolesPage())).toBe(true);
    expect(isValidElement(await OrgsPage({ searchParams: Promise.resolve({}) }))).toBe(true);
    expect(isValidElement(await AuditPage())).toBe(true);
  });

  it('allows nexus.audit-only users to open the audit page but not roles or orgs', async () => {
    mocks.userHasPermission.mockImplementation(
      async (_userId: string, permission: Permission) => permission === 'nexus.audit',
    );
    await expectPageRedirect(RolesPage(), '/');
    await expectPageRedirect(OrgsPage({ searchParams: Promise.resolve({}) }), '/');
    expect(isValidElement(await AuditPage())).toBe(true);
  });
});
