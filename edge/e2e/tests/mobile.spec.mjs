import { test, expect } from '@playwright/test';

test.describe('mobile layout (375x667)', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('public home has no horizontal overflow', async ({ page }) => {
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('workspace login form is visible and fits the mobile viewport', async ({ page }) => {
    await page.goto('/app');
    const box = await page.locator('#loginEmail').boundingBox();
    expect(box).not.toBeNull();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
  });

  test('lang toggle is reachable on mobile', async ({ page }) => {
    await page.goto('/');
    const box = await page.locator('#langToggle').boundingBox();
    expect(box).not.toBeNull();
    expect(box.x + box.width).toBeLessThanOrEqual(375);
  });
});
