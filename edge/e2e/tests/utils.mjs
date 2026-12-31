// Shared helpers for the ResourceBridge e2e specs.
export const DEMO_ACCOUNTS = [
  { key: 'admin', email: 'admin@resourcebridge.demo', password: 'AdminDemo!2026', name: 'Demo Admin', role: 'admin' },
  { key: 'moderator', email: 'moderator@resourcebridge.demo', password: 'ModeratorDemo!2026', name: 'Demo Moderator', role: 'moderator' },
  { key: 'provider', email: 'provider@resourcebridge.demo', password: 'ProviderDemo!2026', name: 'Demo Provider (Rahim)', role: 'provider' },
  { key: 'provider2', email: 'provider2@resourcebridge.demo', password: 'Provider2Demo!2026', name: 'Demo Provider 2 (Selina)', role: 'provider' },
  { key: 'requester', email: 'requester@resourcebridge.demo', password: 'RequesterDemo!2026', name: 'Demo Requester', role: 'requester' },
  { key: 'requester2', email: 'requester2@resourcebridge.demo', password: 'Requester2Demo!2026', name: 'Demo Requester 2', role: 'requester' },
];

// Log in through the real /app login form (fills #loginEmail/#loginPassword,
// submits #loginForm, then waits for the workspace to appear).
export async function loginViaUi(page, account) {
  await page.goto('/app');
  await page.fill('#loginEmail', account.email);
  await page.fill('#loginPassword', account.password);
  await page.click('#loginForm button[type="submit"]');
  await page.waitForSelector('#workspace:not([hidden])', { state: 'visible', timeout: 10000 });
  await page.waitForFunction(() => {
    const chip = document.getElementById('userChip');
    return !!chip && chip.textContent.indexOf('(') !== -1;
  });
}

export async function logoutViaUi(page) {
  await page.click('#logoutBtn');
  await page.waitForSelector('#authPanel:not([hidden])', { state: 'visible', timeout: 10000 });
}

// Login via the JSON API (for API-level assertions in the same test).
export async function loginRequestToken(request, email, password) {
  const res = await request.post('/api/auth/login', { data: { email, password } });
  const data = await res.json();
  if (!data.token) throw new Error('login failed: ' + JSON.stringify(data));
  return data.token;
}
