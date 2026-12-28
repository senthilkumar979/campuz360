import { test, expect } from '@playwright/test';

test('shell home renders brand', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: /One platform\.\s*Connected campus experiences\./i }),
  ).toBeVisible();
});
test('signed-out nexus redirects to login via shell rewrite', async ({ page }) => {
  await page.goto('/nexus');
  await expect(page).toHaveURL(/\/nexus\/login(?:\?.*)?$/);
  await expect(page.getByRole('heading', { level: 1, name: /^Sign in$/i })).toBeVisible();
});

test('handbook renders docs index', async ({ page }) => {
  await page.goto('/handbook');
  await expect(page.getByRole('heading', { level: 1, name: /Campuz360 docs/i })).toBeVisible();

  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Architecture' }),
  ).toHaveAttribute('href', '/handbook/architecture');

  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'MFE boundaries' }),
  ).toHaveAttribute('href', '/handbook/boundaries');

  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Module · Shell' }),
  ).toHaveAttribute('href', '/handbook/module-shell');
});
