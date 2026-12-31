import { test, expect } from '@playwright/test';
import { DEMO_ACCOUNTS, loginViaUi } from './utils.mjs';

test('language toggle switches the public home between English and Bengali', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const h1 = page.locator('h1[data-i18n="heroTitle"]');
  await expect(h1).toContainText('Share Resources');
  await page.click('#langToggle');
  await expect(page.locator('html')).toHaveAttribute('lang', 'bn');
  await expect(h1).toContainText('সম্পদ');
  // The toggle now offers English (it shows the target language name).
  await expect(page.locator('#langToggle')).toHaveText('English');
  // The choice persists across reloads (localStorage rb_lang).
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'bn');
});

test('language toggle translates the workspace labels', async ({ page }) => {
  await page.goto('/app');
  const loginBtn = page.locator('#loginForm button[type="submit"]');
  await expect(loginBtn).toContainText('Log in');
  await page.click('#langToggle');
  await expect(page.locator('html')).toHaveAttribute('lang', 'bn');
  await expect(loginBtn).toContainText('লগ ইন');
});

test('logging in as a bn-locale account should apply Bengali to the workspace', async ({ page }) => {
  // provider2 is seeded with locale 'bn'.
  await loginViaUi(page, DEMO_ACCOUNTS[3]);
  const lang = await page.evaluate(() => document.documentElement.getAttribute('lang'));
  expect(lang).toBe('bn');
});
