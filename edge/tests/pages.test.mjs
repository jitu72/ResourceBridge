import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestEnv, call } from './helpers.mjs';

test('GET / serves bilingual accessible home with directory', async () => {
  const env = createTestEnv();
  const r = await call(env, 'GET', '/');
  assert.equal(r.status, 200);
  assert.match(r.res.headers.get('content-type') || '', /text\/html/);
  assert.match(r.text, /ResourceBridge/);
  assert.match(r.text, /id="homeResults"/);
  assert.match(r.text, /id="langToggle"/);
  assert.match(r.text, /data-i18n="heroTitle"/);
  assert.match(r.text, /class="skip"/);
  assert.match(r.text, /\/assets\/app\.js/);
  assert.match(r.text, /\/assets\/styles\.css/);
});

test('GET /app serves workspace with login, dashboards, moderation and admin panels', async () => {
  const env = createTestEnv();
  const r = await call(env, 'GET', '/app');
  assert.equal(r.status, 200);
  for (const needle of ['id="loginForm"', 'id="workspace"', 'id="dashboardCards"', 'id="matchForm"', 'id="bookingForm"', 'id="resourceForm"', 'id="proposalForm"', 'id="moderationPanel"', 'id="adminPanel"', 'id="status"', 'id="orgForm"', 'id="orgList"', 'id="matchOrg"', 'id="calendarForm"', 'id="calendarResource"', 'id="calendarResults"', 'id="utilForm"', 'id="utilResults"', 'data-i18n-aria="loadCalendar"']) {
    assert.ok(r.text.includes(needle), 'missing ' + needle);
  }
});

test('GET /docs is public and contains credentials, disclosures and limitations', async () => {
  const env = createTestEnv();
  const r = await call(env, 'GET', '/docs');
  assert.equal(r.status, 200);
  for (const needle of [
    'admin@resourcebridge.demo', 'AdminDemo!2026',
    'moderator@resourcebridge.demo', 'ModeratorDemo!2026',
    'provider@resourcebridge.demo', 'ProviderDemo!2026',
    'requester@resourcebridge.demo', 'RequesterDemo!2026',
    'Muse Ember 1.1 Free',
    'Runtime dependencies',
    'Known limitations',
    'PBKDF2',
    '409', 'peak', 'BDT', 'estimated', 'protected', 'poisha',
  ]) {
    assert.ok(r.text.includes(needle), 'docs missing: ' + needle);
  }
});

test('assets are served with correct content types', async () => {
  const env = createTestEnv();
  const js = await call(env, 'GET', '/assets/app.js');
  assert.equal(js.status, 200);
  assert.match(js.res.headers.get('content-type') || '', /javascript/);
  assert.match(js.text, /\/api\/auth\/me/);

  const css = await call(env, 'GET', '/assets/styles.css');
  assert.equal(css.status, 200);
  assert.match(css.res.headers.get('content-type') || '', /text\/css/);
  assert.match(css.text, /:focus-visible|focus-visible/);
  assert.match(css.text, /prefers-reduced-motion/);
  assert.match(js.text, /BDT/);
  assert.match(js.text, /organizations/);
  assert.match(js.text, /availability/);
  assert.match(js.text, /utilization/);
  assert.match(js.text, /\u0989\u09aa\u09b2\u09ac\u09cd\u09a7\u09a4\u09be/); // Bengali calendar label present
  assert.ok(!js.text.includes('USD'), 'no US currency label in client JS');
  assert.match(js.text, /price_per_day_bdt_poisha:Number/, 'client sends BDT poisha field');
});

test('unknown api route -> 404 JSON error shape', async () => {
  const env = createTestEnv();
  const r = await call(env, 'GET', '/api/nope');
  assert.equal(r.status, 404);
  assert.equal(r.data.error.code, 'not_found');
});
