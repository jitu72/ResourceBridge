import { test, expect } from '@playwright/test';
import { DEMO_ACCOUNTS } from './utils.mjs';

test('every demo account can log in through the /app login form', async ({ browser }) => {
  for (const account of DEMO_ACCOUNTS) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto('/app');
    await page.fill('#loginEmail', account.email);
    await page.fill('#loginPassword', account.password);
    await page.click('#loginForm button[type="submit"]');
    await page.waitForSelector('#workspace:not([hidden])', { state: 'visible', timeout: 10000 });
    await expect(page.locator('#userChip')).toContainText(account.name);
    await expect(page.locator('#userChip')).toContainText(`(${account.role})`);
    const authHidden = await page.evaluate(() => document.getElementById('authPanel').hidden);
    expect(authHidden).toBe(true);
    await ctx.close();
  }
});

test('quick-login buttons sign in each demo role', async ({ browser }) => {
  for (const key of ['admin', 'moderator', 'provider', 'provider2', 'requester', 'requester2']) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto('/app');
    await page.click(`[data-quick-login="${key}"]`);
    await page.waitForSelector('#workspace:not([hidden])', { state: 'visible', timeout: 10000 });
    const chip = await page.locator('#userChip').textContent();
    expect(chip).toContain('Demo ');
    await ctx.close();
  }
});

test('wrong password shows an error and keeps the login form', async ({ page }) => {
  await page.goto('/app');
  await page.fill('#loginEmail', 'admin@resourcebridge.demo');
  await page.fill('#loginPassword', 'WrongPassword!1');
  await page.click('#loginForm button[type="submit"]');
  await page.waitForSelector('#status:not([hidden])', { timeout: 10000 });
  await expect(page.locator('#status')).toContainText('Invalid email or password.');
  const authVisible = await page.evaluate(() => !document.getElementById('authPanel').hidden);
  expect(authVisible).toBe(true);
});

test('self-registration works for a new requester via the register form', async ({ page }) => {
  await page.goto('/app');
  await page.click('details > summary');
  await page.fill('#regName', 'E2E Tester');
  await page.fill('#regEmail', 'e2e-tester@resourcebridge.demo');
  await page.fill('#regPassword', 'E2ETest!2026');
  await page.selectOption('#regRole', 'requester');
  await page.click('#registerForm button[type="submit"]');
  await page.waitForSelector('#workspace:not([hidden])', { state: 'visible', timeout: 10000 });
  await expect(page.locator('#userChip')).toContainText('E2E Tester');
});

test('admin cannot self-register as another role via the API', async ({ request }) => {
  // login as admin first (cookie jar)
  const login = await request.post('/api/auth/login', { data: { email: 'admin@resourcebridge.demo', password: 'AdminDemo!2026' } });
  const { token } = await login.json();
  const reg = await request.post('/api/auth/register', {
    data: { name: 'Wannabe', email: 'wannabe@resourcebridge.demo', password: 'WannabeDemo!2026', role: 'admin' },
    headers: { Authorization: 'Bearer ' + token },
  });
  expect(reg.status()).toBe(403);
});
