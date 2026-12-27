import { test, expect, type Page } from '@playwright/test';

const NEXUS_HOME = '/nexus';
const NEXUS_LOGIN = '/nexus/login';
const ADMIN_ROUTES = [
  { path: '/nexus/admin/roles', heading: /Roles & permissions/i },
  { path: '/nexus/admin/orgs', heading: /Organizational units/i },
  { path: '/nexus/admin/audit', heading: /Access audit/i },
] as const;

const USER_CREDS = readCreds('NEXUS_E2E_USER_EMAIL', 'NEXUS_E2E_USER_PASSWORD');
const ADMIN_CREDS = readCreds('NEXUS_E2E_ADMIN_EMAIL', 'NEXUS_E2E_ADMIN_PASSWORD');
const SUSPENDED_CREDS = readCreds('NEXUS_E2E_SUSPENDED_EMAIL', 'NEXUS_E2E_SUSPENDED_PASSWORD');

function readCreds(emailVar: string, passwordVar: string) {
  const email = process.env[emailVar];
  const password = process.env[passwordVar];
  return email && password ? { email, password } : null;
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto(NEXUS_LOGIN);
  await page.getByLabel(/Campus email/i).fill(email);
  await page.getByLabel(/^Password$/i).fill(password);
  await page.getByRole('button', { name: /^Sign in$/i }).click();
  await expect(page).toHaveURL(/\/nexus\/?$/);
  await expect(page.getByRole('heading', { name: /Identity dashboard/i })).toBeVisible();
}

async function expectRedirectTo(page: Page, targetPath: string, expectedPath: string) {
  await page.goto(targetPath);
  const pattern = new RegExp(`${expectedPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/?(?:\\?.*)?$`);
  await expect(page).toHaveURL(pattern);
}

test.describe('Nexus authentication and admin authorization', () => {
  test('signed-out users redirect to /nexus/login from /nexus and admin routes', async ({ page }) => {
    await expectRedirectTo(page, NEXUS_HOME, NEXUS_LOGIN);
    await expect(page.getByRole('heading', { name: /Sign in/i })).toBeVisible();
    for (const route of ADMIN_ROUTES) {
      await expectRedirectTo(page, route.path, NEXUS_LOGIN);
    }
  });

  test('non-admin user cannot open roles, orgs, or audit routes', async ({ page }) => {
    test.skip(!USER_CREDS, 'Set NEXUS_E2E_USER_EMAIL and NEXUS_E2E_USER_PASSWORD to run.');
    await signIn(page, USER_CREDS!.email, USER_CREDS!.password);
    for (const route of ADMIN_ROUTES) {
      await expectRedirectTo(page, route.path, NEXUS_HOME);
    }
  });

  test('admin user can open roles, orgs, and audit routes', async ({ page }) => {
    test.skip(!ADMIN_CREDS, 'Set NEXUS_E2E_ADMIN_EMAIL and NEXUS_E2E_ADMIN_PASSWORD to run.');
    await signIn(page, ADMIN_CREDS!.email, ADMIN_CREDS!.password);
    for (const route of ADMIN_ROUTES) {
      await page.goto(route.path);
      await expect(page).toHaveURL(new RegExp(`${route.path}/?$`));
      await expect(page.getByRole('heading', { name: route.heading })).toBeVisible();
    }
  });

  test('suspended user has empty permissions and cannot access admin routes', async ({
    page,
    request,
  }) => {
    test.skip(
      !SUSPENDED_CREDS,
      'Set NEXUS_E2E_SUSPENDED_EMAIL and NEXUS_E2E_SUSPENDED_PASSWORD to run.',
    );
    await signIn(page, SUSPENDED_CREDS!.email, SUSPENDED_CREDS!.password);

    const permissionsCard = page.locator('small', { hasText: 'Your permissions' }).locator('..');
    await expect(permissionsCard.locator('b')).toHaveText('0');
    await expect(page.getByRole('link', { name: /^Open$/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^(Roles|Orgs|Audit)$/i })).toHaveCount(0);

    for (const route of ADMIN_ROUTES) {
      await expectRedirectTo(page, route.path, NEXUS_HOME);
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    test.skip(
      !supabaseUrl || !supabaseAnonKey,
      'Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY for RPC assertion.',
    );

    const base = supabaseUrl!.replace(/\/$/, '');
    const authRes = await request.post(`${base}/auth/v1/token?grant_type=password`, {
      headers: { apikey: supabaseAnonKey!, 'content-type': 'application/json' },
      data: { email: SUSPENDED_CREDS!.email, password: SUSPENDED_CREDS!.password },
    });
    expect(authRes.ok()).toBe(true);
    const session = (await authRes.json()) as { access_token: string; user: { id: string } };

    const rpcRes = await request.post(`${base}/rest/v1/rpc/get_user_permissions`, {
      headers: {
        apikey: supabaseAnonKey!,
        authorization: `Bearer ${session.access_token}`,
        'content-type': 'application/json',
      },
      data: { p_user_id: session.user.id },
    });
    expect(rpcRes.ok()).toBe(true);
    expect(await rpcRes.json()).toEqual([]);
  });
});
