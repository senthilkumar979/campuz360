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
  requireAdminCapability: vi.fn(),
  getUserAdminCapabilities: vi.fn(),
  recordAdminSecurityRead: vi.fn(),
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
vi.mock('./admin-grants-server', () => ({
  requireAdminCapability: mocks.requireAdminCapability,
  getUserAdminCapabilities: mocks.getUserAdminCapabilities,
  recordAdminSecurityRead: mocks.recordAdminSecurityRead,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@campuz360/ui', () => ({
  Badge: ({ children }: { children?: ReactNode }) => children ?? null,
  Button: ({ children }: { children?: ReactNode }) => children ?? null,
  Card: ({ children }: { children?: ReactNode }) => children ?? null,
  EmptyState: ({ title }: { title?: string }) => title ?? null,
  FormModal: ({ children }: { children?: ReactNode }) => children ?? null,
  Input: () => null,
  Select: () => null,
  Label: ({ children }: { children?: ReactNode }) => children ?? null,
  ListPagination: () => null,
  ListToolbar: () => null,
  PageIntro: ({ title }: { title?: string }) => title ?? null,
  LandingHero: ({ title }: { title?: string }) => title ?? null,
  CampusModuleIcon: () => null,
  ItemCard: ({ title, children }: { title?: ReactNode; children?: ReactNode }) =>
    React.createElement('article', null, title, children),
  listRange: (page: number, pageSize: number) => ({ from: (page - 1) * pageSize, to: page * pageSize - 1 }),
  listTotalPages: (totalCount: number, pageSize: number) => Math.max(1, Math.ceil(totalCount / pageSize)),
  parseListQuery: () => ({ page: 1, pageSize: 10 }),
  DataTable: () => null,
  ViewToggle: () => null,
  ListViewBar: ({ children }: { children?: ReactNode }) => children ?? null,
  DialogFormFooter: () => null,
  CampusFooter: () => null,
  buildQueryHref: (pathname: string) => pathname,
  compareSortValues: () => 0,
  nextSortDir: () => 'asc',
  parseListView: () => 'table',
  parseSortColumn: (_: unknown, __: unknown, fallback: string) => fallback,
  parseSortDir: () => 'asc',
  ModuleChrome: ({ nav, children }: { nav?: unknown; children?: ReactNode }) =>
    React.createElement('div', { nav } as Record<string, unknown>, children),
  CampusFlashToasts: () => null,
}));
vi.mock('../app/actions', () => ({ signOutAction: vi.fn() }));
vi.mock('../app/admin/orgs/actions', () => ({ createOrgAction: vi.fn() }));
vi.mock('../app/admin/orgs/org-tree-list', () => ({ OrgTreeList: () => null }));

import NexusHome from '../app/page';
import AuditPage from '../app/admin/audit/page';
import OrgsPage from '../app/admin/orgs/page';
import RolesPage from '../app/admin/roles/page';

function createSupabaseStub() {
  return {
    rpc: () => Promise.resolve({ data: [], error: null }),
    from: (table: string) => {
      if (table === 'roles') {
        return {
          select: () => ({
            order: () => ({
              range: () =>
                Promise.resolve({
                  data: [{ id: 'r1', key: 'user', name: 'User', role_permissions: [] }],
                  count: 1,
                }),
            }),
          }),
        };
      }
      if (table === 'campus_memberships') {
        return {
          select: () => ({
            eq: () => ({
              is: () => ({
                order: () => ({
                  limit: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: null }) }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'org_units') {
        return { select: () => ({ order: () => Promise.resolve({ data: [] }) }) };
      }
      if (table === 'audit_events') {
        return {
          select: () => ({
            order: () => ({
              range: () => Promise.resolve({ data: [], count: 0 }),
            }),
          }),
        };
      }
      if (table === 'connect_notifications') {
        return {
          select: (_columns: string, options?: { head?: boolean }) => {
            if (options?.head) {
              return {
                eq: () => ({
                  eq: () => Promise.resolve({ count: 0 }),
                }),
              };
            }
            return {
              eq: () => ({
                order: () => ({
                  limit: () => Promise.resolve({ data: [] }),
                }),
              }),
            };
          },
        };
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
  const supabaseStub = createSupabaseStub();
  const grantCaps = (caps: string[]) => {
    mocks.getUserAdminCapabilities.mockResolvedValue(caps);
    mocks.requireAdminCapability.mockImplementation(async (required: string | string[]) => {
      const list = Array.isArray(required) ? required : [required];
      if (list.some((cap) => caps.includes(cap))) {
        return { ok: true, user: { id: TEST_IDS.admin }, supabase: supabaseStub, capabilities: caps };
      }
      return { ok: false, status: 403, error: 'Insufficient administrator capability.' };
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ id: TEST_IDS.user, email: 'test-user@example.invalid' });
    mocks.getUserPermissions.mockResolvedValue([] as Permission[]);
    mocks.userHasPermission.mockResolvedValue(false);
    mocks.createClient.mockResolvedValue(supabaseStub);
    mocks.recordAdminSecurityRead.mockResolvedValue(undefined);
    grantCaps([]);
  });

  it('redirects signed-out users to /login from /nexus and all admin pages', async () => {
    mocks.getUser.mockResolvedValue(null);
    mocks.requireAdminCapability.mockResolvedValue({ ok: false, status: 401, error: 'Auth required' });
    await expectPageRedirect(NexusHome({ searchParams: Promise.resolve({}) }), '/login');
    await expectPageRedirect(RolesPage({ searchParams: Promise.resolve({}) }), '/login');
    await expectPageRedirect(OrgsPage({ searchParams: Promise.resolve({}) }), '/login');
    await expectPageRedirect(AuditPage({ searchParams: Promise.resolve({}) }), '/login');
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('blocks legacy nexus.admin/nexus.audit users without admin_permission_grants', async () => {
    mocks.getUserPermissions.mockResolvedValue(['nexus.access', 'nexus.admin', 'nexus.audit']);
    mocks.userHasPermission.mockResolvedValue(true);
    grantCaps([]);

    const homeHrefs = collectHrefs(await NexusHome({ searchParams: Promise.resolve({}) }));
    expect(homeHrefs).not.toContain('/nexus/admin/roles');
    expect(homeHrefs).not.toContain('/nexus/admin/orgs');
    expect(homeHrefs).not.toContain('/nexus/admin/administrators');
    expect(homeHrefs).not.toContain('/nexus/admin/audit');
    mocks.createClient.mockClear();
    await expectPageRedirect(RolesPage({ searchParams: Promise.resolve({}) }), '/');
    await expectPageRedirect(OrgsPage({ searchParams: Promise.resolve({}) }), '/');
    await expectPageRedirect(AuditPage({ searchParams: Promise.resolve({}) }), '/');
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it('exposes no module links or admin nav when a suspended user has empty permissions', async () => {
    mocks.getUserPermissions.mockResolvedValue([]);
    grantCaps([]);
    const tree = await NexusHome({ searchParams: Promise.resolve({}) });
    const hrefs = collectHrefs(tree);
    expect(hrefs).not.toContain('/nexus/admin/roles');
    expect(hrefs).not.toContain('/nexus/admin/orgs');
    expect(hrefs).not.toContain('/nexus/admin/administrators');
    expect(hrefs).not.toContain('/nexus/admin/audit');
    for (const mod of MODULES) {
      if (mod.path === '/nexus') continue;
      expect(hrefs).not.toContain(mod.path);
    }
  });

  it('shows admin nav and allows full capability holders to open pages with read auditing', async () => {
    mocks.getUser.mockResolvedValue({ id: TEST_IDS.admin, email: 'test-admin@example.invalid' });
    mocks.getUserPermissions.mockResolvedValue(['nexus.access']);
    grantCaps(['manage_admins', 'manage_users', 'assign_roles', 'manage_organisation', 'view_security_audit']);

    const homeHrefs = collectHrefs(await NexusHome({ searchParams: Promise.resolve({}) }));
    expect(homeHrefs).toEqual(
      expect.arrayContaining([
        '/nexus/admin/roles',
        '/nexus/admin/orgs',
        '/nexus/admin/administrators',
        '/nexus/admin/audit',
      ]),
    );
    expect(isValidElement(await RolesPage({ searchParams: Promise.resolve({}) }))).toBe(true);
    expect(isValidElement(await OrgsPage({ searchParams: Promise.resolve({}) }))).toBe(true);
    expect(isValidElement(await AuditPage({ searchParams: Promise.resolve({}) }))).toBe(true);
    expect(mocks.recordAdminSecurityRead).toHaveBeenCalledWith(supabaseStub, 'page.admin.roles', expect.any(Object));
    expect(mocks.recordAdminSecurityRead).toHaveBeenCalledWith(supabaseStub, 'page.admin.audit', expect.any(Object));
  });

  it('enforces granular isolation and immediate revocation across roles, orgs, and audit', async () => {
    grantCaps(['view_security_audit']);
    await expectPageRedirect(RolesPage({ searchParams: Promise.resolve({}) }), '/');
    await expectPageRedirect(OrgsPage({ searchParams: Promise.resolve({}) }), '/');
    expect(isValidElement(await AuditPage({ searchParams: Promise.resolve({}) }))).toBe(true);

    grantCaps(['assign_roles']);
    expect(isValidElement(await RolesPage({ searchParams: Promise.resolve({}) }))).toBe(true);
    await expectPageRedirect(OrgsPage({ searchParams: Promise.resolve({}) }), '/');
    await expectPageRedirect(AuditPage({ searchParams: Promise.resolve({}) }), '/');

    grantCaps(['manage_organisation']);
    expect(isValidElement(await OrgsPage({ searchParams: Promise.resolve({}) }))).toBe(true);
    await expectPageRedirect(RolesPage({ searchParams: Promise.resolve({}) }), '/');

    grantCaps([]);
    await expectPageRedirect(OrgsPage({ searchParams: Promise.resolve({}) }), '/');
  });
});
