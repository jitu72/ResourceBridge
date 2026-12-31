import { test, expect } from '@playwright/test';
import { DEMO_ACCOUNTS, loginViaUi, logoutViaUi, loginRequestToken } from './utils.mjs';

async function waitForBookingResourceSelect(page) {
  await page.waitForFunction(() => {
    const s = document.getElementById('bookingResource');
    return !!s && s.options.length > 1;
  }, undefined, { timeout: 10000 });
}

test('requester books a laptop set and the owning provider approves it', async ({ page, request }) => {
  await loginViaUi(page, DEMO_ACCOUNTS[4]); // requester
  await waitForBookingResourceSelect(page);
  await page.selectOption('#bookingResource', '3');
  await page.fill('#bkStart', '2027-06-10T09:00');
  await page.fill('#bkEnd', '2027-06-10T12:00');
  await page.fill('#bkQty', '2');
  await page.fill('#bkPurpose', 'E2E laptop training');
  await page.click('#bookingForm button[type="submit"]');

  // The new booking shows up in the requester's booking list as pending.
  const row = page.locator('#bookingList tbody tr', { hasText: '2027-06-10' });
  await expect(row).toBeVisible();
  await expect(row).toContainText('pending');

  // Confirm via the API that the booking exists with the chosen purpose.
  const token = await loginRequestToken(request, DEMO_ACCOUNTS[4].email, DEMO_ACCOUNTS[4].password);
  const listRes = await request.get('/api/bookings', { headers: { Authorization: 'Bearer ' + token } });
  const list = await listRes.json();
  const created = list.bookings.find((b) => b.purpose === 'E2E laptop training');
  expect(created).toBeTruthy();
  expect(created.status).toBe('pending');
  expect(created.resource_id).toBe(3);

  // Logout and log in as provider 2 (owns resource 3), then approve the booking.
  await logoutViaUi(page);
  await loginViaUi(page, DEMO_ACCOUNTS[3]); // provider2
  const row2 = page.locator('#bookingList tbody tr', { hasText: '2027-06-10' });
  await expect(row2).toBeVisible();
  await row2.locator('button[data-bkact="approve"]').click();
  await expect(row2).toContainText('approved');
});

test('booking that would exceed capacity is rejected', async ({ page, request }) => {
  await loginViaUi(page, DEMO_ACCOUNTS[4]); // requester
  await waitForBookingResourceSelect(page);
  await page.selectOption('#bookingResource', '2');
  // Resource 2 has 1 already-approved unit on 2027-01-10 09:00-17:00; ask for 4.
  await page.fill('#bkStart', '2027-01-10T08:00');
  await page.fill('#bkEnd', '2027-01-10T18:00');
  await page.fill('#bkQty', '4');
  await page.fill('#bkPurpose', 'Overlap attempt');
  await page.click('#bookingForm button[type="submit"]');
  await expect(page.locator('#status')).toContainText('Overlap');

  const token = await loginRequestToken(request, DEMO_ACCOUNTS[4].email, DEMO_ACCOUNTS[4].password);
  const listRes = await request.get('/api/bookings', { headers: { Authorization: 'Bearer ' + token } });
  const list = await listRes.json();
  expect(list.bookings.some((b) => b.purpose === 'Overlap attempt')).toBe(false);
});

test('only the owning provider can approve a booking', async ({ request }) => {
  // Requester creates a booking on resource 3 (owned by provider2).
  const reqToken = await loginRequestToken(request, DEMO_ACCOUNTS[4].email, DEMO_ACCOUNTS[4].password);
  const createRes = await request.post('/api/bookings', {
    data: { resource_id: 3, start_at: '2027-07-01T09:00:00.000Z', ends_at: '2027-07-01T12:00:00.000Z', quantity: 1, purpose: 'API booking' },
    headers: { Authorization: 'Bearer ' + reqToken },
  });
  expect(createRes.status()).toBe(201);
  const created = await createRes.json();
  const bookingId = created.booking.id;

  // The plain provider (owner of other resources) may not approve it.
  const wrongToken = await loginRequestToken(request, DEMO_ACCOUNTS[2].email, DEMO_ACCOUNTS[2].password);
  const wrong = await request.patch('/api/bookings/' + bookingId, {
    data: { action: 'approve' },
    headers: { Authorization: 'Bearer ' + wrongToken },
  });
  expect(wrong.status()).toBe(403);

  // The owning provider (provider2) may approve it.
  const ownerToken = await loginRequestToken(request, DEMO_ACCOUNTS[3].email, DEMO_ACCOUNTS[3].password);
  const ok = await request.patch('/api/bookings/' + bookingId, {
    data: { action: 'approve' },
    headers: { Authorization: 'Bearer ' + ownerToken },
  });
  expect(ok.status()).toBe(200);
  const okData = await ok.json();
  expect(okData.booking.status).toBe('approved');
});
