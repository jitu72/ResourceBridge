import { test, expect } from '@playwright/test';

test('GET / serves the public home with directory, nav and asset links', async ({ page, request }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/ResourceBridge/);
  await expect(page.locator('h1[data-i18n="heroTitle"]')).toBeVisible();
  await expect(page.locator('#homeSearch')).toBeVisible();
  await expect(page.locator('#homeResults')).toBeVisible();
  await expect(page.locator('#langToggle')).toBeVisible();
  await expect(page.locator('a.skip')).toHaveAttribute('href', '#main');
  await expect(page.locator('nav.main a[href="/docs"]')).toHaveAttribute('href', '/docs');
  // The home directory auto-loads public resources (first cards rendered).
  await expect(page.locator('#homeResults article').first()).toBeVisible();
  // Assets are served with correct content types.
  const js = await request.get('/assets/app.js');
  expect(js.status()).toBe(200);
  expect(js.headers()['content-type']).toMatch(/javascript/);
  const css = await request.get('/assets/styles.css');
  expect(css.status()).toBe(200);
  expect(css.headers()['content-type']).toMatch(/text\/css/);
});

test('GET /docs is public and contains credentials, disclosures and limitations', async ({ request }) => {
  const res = await request.get('/docs');
  expect(res.status()).toBe(200);
  const text = await res.text();
  for (const needle of [
    'admin@resourcebridge.demo', 'AdminDemo!2026',
    'moderator@resourcebridge.demo', 'ModeratorDemo!2026',
    'provider@resourcebridge.demo', 'ProviderDemo!2026',
    'requester@resourcebridge.demo', 'RequesterDemo!2026',
    'Runtime dependencies', 'Known limitations', 'PBKDF2',
    'estimated', 'protected', 'poisha',
  ]) {
    expect(text).toContain(needle);
  }
});

test('GET /app without login shows the login form and hides the workspace', async ({ page }) => {
  await page.goto('/app');
  await expect(page.locator('#loginForm')).toBeVisible();
  const workspaceHidden = await page.evaluate(() => document.getElementById('workspace').hidden);
  expect(workspaceHidden).toBe(true);
  const authVisible = await page.evaluate(() => !document.getElementById('authPanel').hidden);
  expect(authVisible).toBe(true);
});

test('health endpoint reports ok and db connectivity', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.status()).toBe(200);
  const data = await res.json();
  expect(data.ok).toBe(true);
  expect(data.db).toBe(true);
});

test('unknown API route returns a 404 JSON error', async ({ request }) => {
  const res = await request.get('/api/nope');
  expect(res.status()).toBe(404);
  const data = await res.json();
  expect(data.error.code).toBe('not_found');
});

test('unknown page returns the 404 HTML page', async ({ request }) => {
  const res = await request.get('/nope');
  expect(res.status()).toBe(404);
  expect((await res.text())).toContain('Not found');
});
