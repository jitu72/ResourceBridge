import { test, expect } from '@playwright/test';
import { DEMO_ACCOUNTS, loginViaUi } from './utils.mjs';

test('match form returns ranked explainable matches', async ({ page }) => {
  await loginViaUi(page, DEMO_ACCOUNTS[4]); // requester
  await page.fill('#matchQ', 'projector');
  await page.selectOption('#matchCat', 'equipment');
  await page.fill('#matchQty', '1');
  await page.fill('#matchStart', '2027-03-01T09:00');
  await page.fill('#matchEnd', '2027-03-01T17:00');
  await page.click('#matchForm button[type="submit"]');
  await page.waitForSelector('#matchResults article', { timeout: 10000 });
  const titles = await page.locator('#matchResults article h3').allTextContents();
  expect(titles).toContain('HD projector with screen');
  // Every match card explains itself with at least one reason.
  const reasonCount = await page.locator('#matchResults article ul li').count();
  expect(reasonCount).toBeGreaterThan(0);
  for (let i = 0; i < (await page.locator('#matchResults article').count()); i++) {
    await expect(page.locator('#matchResults article').nth(i)).toContainText('Match score');
  }
});

test('matches API returns bilingual reasons for every match', async ({ request }) => {
  const res = await request.get('/api/matches?q=projector&category=equipment&quantity=1&start_at=2027-03-01T09:00:00.000Z&ends_at=2027-03-01T17:00:00.000Z');
  expect(res.status()).toBe(200);
  const data = await res.json();
  expect(data.matches.length).toBeGreaterThan(0);
  for (const m of data.matches) {
    expect(m.resource.id).toBeTruthy();
    expect(m.breakdown).toBeTruthy();
    expect(m.reasons.length).toBeGreaterThan(0);
    for (const r of m.reasons) {
      expect(r.code).toBeTruthy();
      expect(typeof r.en).toBe('string');
      expect(typeof r.bn).toBe('string');
      expect(r.en.length).toBeGreaterThan(0);
      expect(r.bn.length).toBeGreaterThan(0);
    }
  }
  // Ranked results: the best match for "projector" must be the projector.
  expect(data.matches[0].resource.id).toBe(2);
  expect(data.matches[0].resource.title).toBe('HD projector with screen');
});

test('matches exclude resources that cannot satisfy the requested quantity', async ({ request }) => {
  const res = await request.get('/api/matches?category=venue&quantity=2&start_at=2027-03-01T09:00:00.000Z&ends_at=2027-03-01T17:00:00.000Z');
  const data = await res.json();
  expect(data.matches.some((m) => m.resource.id === 1)).toBe(false); // hall has quantity 1
  expect(data.matches.some((m) => m.resource.id === 8)).toBe(false); // reading room set has quantity 1
});
