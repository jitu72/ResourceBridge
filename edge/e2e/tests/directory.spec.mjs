import { test, expect } from '@playwright/test';
import { DEMO_ACCOUNTS, loginViaUi } from './utils.mjs';

test('home search redirects to /app with the query prefilled', async ({ page }) => {
  await page.goto('/');
  await page.fill('#homeQ', 'projector');
  await page.click('#homeSearch button[type="submit"]');
  await page.waitForURL(/\/app\?/);
  await expect(page.locator('#dirQ')).toHaveValue('projector');
});

test('directory search filters by keyword', async ({ page }) => {
  await loginViaUi(page, DEMO_ACCOUNTS[4]); // the Directory form lives in the workspace
  await page.fill('#dirQ', 'projector');
  await page.click('#dirSearch button[type="submit"]');
  // q=projector matches exactly the projector listing (paused ones are excluded).
  await expect(page.locator('#dirResults article')).toHaveCount(1);
  const titles = await page.locator('#dirResults article h3').allTextContents();
  expect(titles).toContain('HD projector with screen');
  expect(titles.some((t) => t.includes('Community hall'))).toBe(false);
});

test('directory search by category shows only venue resources', async ({ page }) => {
  await loginViaUi(page, DEMO_ACCOUNTS[4]);
  await page.selectOption('#dirCat', 'venue');
  await page.click('#dirSearch button[type="submit"]');
  await expect(page.locator('#dirResults article')).toHaveCount(2);
  const titles = await page.locator('#dirResults article h3').allTextContents();
  expect(titles).toContain('Community hall for study circles');
  expect(titles.some((t) => t.includes('HD projector'))).toBe(false);
});

test('directory search with free-only shows only free resources', async ({ page }) => {
  await loginViaUi(page, DEMO_ACCOUNTS[4]);
  await page.check('#dirFree');
  await page.click('#dirSearch button[type="submit"]');
  // free=1 leaves exactly the four zero-price active listings.
  await expect(page.locator('#dirResults article')).toHaveCount(4);
  const titles = await page.locator('#dirResults article h3').allTextContents();
  expect(titles).not.toContain('HD projector with screen');
});

test('paused resources are hidden from the public directory search', async ({ page }) => {
  await loginViaUi(page, DEMO_ACCOUNTS[4]);
  await page.fill('#dirQ', 'chairs');
  await page.click('#dirSearch button[type="submit"]');
  // 'chairs' matches the paused 'Extra chairs...' (must be hidden) and the
  // Khulna library reading room set; only the latter is visible.
  await expect(page.locator('#dirResults article')).toHaveCount(1);
  const titles = await page.locator('#dirResults article h3').allTextContents();
  expect(titles.some((t) => t.includes('Extra chairs and tables set'))).toBe(false);
});
