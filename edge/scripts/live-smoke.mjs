#!/usr/bin/env node
// ResourceBridge live smoke verification — repeatable, fetch-only, no deps.
//
// Verifies the deployed Worker at
//   https://resourcebridge-edge.2023100000453.workers.dev
// (override with RB_BASE_URL or --base=<url> for a local `wrangler dev`).
//
// Safety rules enforced by construction:
//   * Only the six public synthetic demo accounts from edge/seed.sql are used.
//   * Exactly one new synthetic listing is created (as demo provider), with a
//     unique LIVE-SMOKE-<token> label in title/description/tags and in every
//     booking/proposal created against it. Seeded resources/users/orgs are
//     only read, never modified.
//   * Supported normal API inputs only — no fuzzing, no wrong-password or
//     lockout probing, no attempts to suspend/delete seeded rows.
//   * The test listing is paused (owner pause) before exit; a finally-block
//     best-effort pause/suspend runs even if a check fails mid-flow.
//   * Tokens/passwords are never printed. Exit code 0 = all checks pass,
//     1 = any FAIL/BLOCKED/problem (problems are reported, never faked green).
//
// Usage:  node edge/scripts/live-smoke.mjs [--base=<url>]

import { randomUUID } from 'node:crypto';

const DEFAULT_BASE = 'https://resourcebridge-edge.2023100000453.workers.dev';
const baseArg = process.argv.find((a) => a.startsWith('--base='));
const BASE = (baseArg ? baseArg.slice('--base='.length) : process.env.RB_BASE_URL || DEFAULT_BASE).replace(/\/+$/, '');

const DEMO = [
  { key: 'admin', email: 'admin@resourcebridge.demo', password: 'AdminDemo!2026', role: 'admin' },
  { key: 'moderator', email: 'moderator@resourcebridge.demo', password: 'ModeratorDemo!2026', role: 'moderator' },
  { key: 'provider', email: 'provider@resourcebridge.demo', password: 'ProviderDemo!2026', role: 'provider' },
  { key: 'provider2', email: 'provider2@resourcebridge.demo', password: 'Provider2Demo!2026', role: 'provider' },
  { key: 'requester', email: 'requester@resourcebridge.demo', password: 'RequesterDemo!2026', role: 'requester' },
  { key: 'requester2', email: 'requester2@resourcebridge.demo', password: 'Requester2Demo!2026', role: 'requester' },
];

const checks = [];
const startedAt = new Date();
const runStamp = startedAt.toISOString().replace(/\D/g, '').slice(0, 14);
const token = ('ls' + runStamp + randomUUID().replace(/-/g, '').slice(0, 10)).toLowerCase();
const LABEL = 'LIVE-SMOKE-' + token;

// Booking window: +45 days from today, 09:00-17:00 UTC (8h = 1 started day).
const day0 = new Date(Date.UTC(startedAt.getUTCFullYear(), startedAt.getUTCMonth(), startedAt.getUTCDate() + 45, 9, 0, 0));
const W_START = day0.toISOString();
const W_END = new Date(day0.getTime() + 8 * 3600e3).toISOString();
const W_NEXT_START = new Date(day0.getTime() + 86400e3).toISOString();
const W_NEXT_END = new Date(day0.getTime() + 86400e3 + 8 * 3600e3).toISOString();
const AVAIL_FROM = new Date(day0.getTime() - 7 * 86400e3).toISOString();
const AVAIL_TO = new Date(day0.getTime() + 30 * 86400e3 + 8 * 3600e3).toISOString();
const DAY_START = new Date(Date.UTC(day0.getUTCFullYear(), day0.getUTCMonth(), day0.getUTCDate()));
const CAL_FROM = new Date(DAY_START.getTime() - 86400e3).toISOString();
const CAL_TO = new Date(DAY_START.getTime() + 2 * 86400e3).toISOString(); // 3 day buckets
const UTIL_FROM = DAY_START.toISOString();
const UTIL_TO = new Date(DAY_START.getTime() + 2 * 86400e3).toISOString(); // 2 days capacity

function dhakaStamp(d) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).format(d) + ' Asia/Dhaka';
}

function snippet(value, max = 420) {
  let s;
  try {
    s = JSON.stringify(value, (k, v) => (k === 'token' || k === 'password' ? '[redacted]' : v));
  } catch { s = String(value); }
  if (s === undefined) s = String(value);
  return s.length > max ? s.slice(0, max) + '…' : s;
}

function check(id, name, expected, ok, observed) {
  const status = ok === null ? 'BLOCKED' : ok ? 'PASS' : 'FAIL';
  const at = new Date();
  checks.push({ id, status, name, expected, observed, atUtc: at.toISOString(), atDhaka: dhakaStamp(at) });
  console.log(`[${status}] ${id} ${name} | expected: ${expected} | observed: ${observed} | at: ${at.toISOString()}`);
  return status;
}

// --- HTTP helper (Bearer session + CSRF header on mutations; cookie captured at login) ---
async function api(method, path, { token: bearer, cookie, body } = {}) {
  const headers = { Accept: 'application/json', 'User-Agent': 'ResourceBridge-live-smoke/1.0 (Node fetch)' };
  if (bearer) headers.Authorization = 'Bearer ' + bearer;
  if (cookie) headers.Cookie = cookie;
  if (method !== 'GET') headers['X-ResourceBridge-Action'] = '1';
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const t0 = Date.now();
  const res = await fetch(BASE + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* HTML pages */ }
  return { status: res.status, data, text, contentType: res.headers.get('content-type') || '', setCookie: res.headers.get('set-cookie') || '', ms: Date.now() - t0 };
}

const sessions = new Map(); // key -> {token, cookie, user}
let resourceId = null;
let bookingAId = null;
let bookingBId = null;
let bookingCId = null;
let proposalId = null;
let pausedDone = false;
let finalListingStatus = 'not-created';

async function cleanupListing() {
  if (!resourceId || pausedDone) return;
  const prov = sessions.get('provider');
  const mod = sessions.get('moderator');
  if (prov) {
    try {
      const r = await api('PATCH', `/api/resources/${resourceId}`, { token: prov.token, body: { status: 'paused' } });
      if (r.status === 200 && r.data?.resource?.status === 'paused') { pausedDone = true; finalListingStatus = 'paused'; console.log(`[CLEANUP] test listing ${resourceId} paused by owner`); return; }
      console.log(`[CLEANUP] owner pause -> HTTP ${r.status} ${snippet(r.data ?? r.text)}`);
    } catch (e) { console.log('[CLEANUP] owner pause error: ' + e.message); }
  }
  if (mod) { // moderation never activated it (still pending): suspend our own listing so it is not public
    try {
      const r = await api('PATCH', `/api/resources/${resourceId}`, { token: mod.token, body: { status: 'suspended' } });
      if (r.status === 200) { pausedDone = true; finalListingStatus = r.data?.resource?.status || 'suspended'; console.log(`[CLEANUP] test listing ${resourceId} suspended by moderator (pause was not available)`); return; }
      console.log(`[CLEANUP] moderator suspend -> HTTP ${r.status} ${snippet(r.data ?? r.text)}`);
    } catch (e) { console.log('[CLEANUP] moderator suspend error: ' + e.message); }
  }
  console.log(`[CLEANUP] WARNING: could not pause/suspend test listing ${resourceId} — manual follow-up needed`);
}

async function logoutQuiet(key) {
  const s = sessions.get(key);
  if (!s) return;
  try { await api('POST', '/api/auth/logout', { token: s.token, body: {} }); } catch { /* best effort */ }
  sessions.delete(key);
}

async function main() {
  console.log(`ResourceBridge live smoke | base=${BASE} | label=${LABEL}`);
  console.log(`token=${token} | window=${W_START}..${W_END} | node=${process.version} | start=${startedAt.toISOString()} (${dhakaStamp(startedAt)})`);

  // ---------- 1. Public pages, health, docs ----------
  {
    const h = await api('GET', '/api/health');
    check('pub-01', 'GET /api/health', '200 {ok:true,db:true,service:resourcebridge-edge}', h.status === 200 && h.data?.ok === true && h.data?.db === true && h.data?.service === 'resourcebridge-edge', `HTTP ${h.status} ${snippet(h.data ?? h.text, 220)}`);
  }
  for (const [id, path, needle, name] of [
    ['pub-02', '/', 'id="homeSearch"', 'GET / home page'],
    ['pub-03', '/app', 'id="loginForm"', 'GET /app workspace login form'],
    ['pub-04', '/docs', 'Demo credentials', 'GET /docs public documentation'],
    ['pub-05', '/assets/app.js', '/api/auth/login', 'GET /assets/app.js'],
    ['pub-06', '/assets/styles.css', ':root', 'GET /assets/styles.css'],
  ]) {
    const r = await api('GET', path);
    check(id, name, `200 text/html-or-asset containing ${JSON.stringify(needle)}`, r.status === 200 && r.text.includes(needle), `HTTP ${r.status} ${r.contentType} bytes=${r.text.length} containsNeedle=${r.text.includes(needle)}`);
  }
  {
    const docs = await api('GET', '/docs');
    const missing = DEMO.filter((a) => !docs.text.includes(a.email) || !docs.text.includes(a.password)).map((a) => a.email);
    check('pub-07', 'public /docs lists all six demo credentials', 'all 6 demo emails+passwords present in /docs', docs.status === 200 && missing.length === 0, missing.length ? `missing: ${missing.join(',')}` : 'all 6 present');
    const pub = await api('GET', '/api/resources?limit=100');
    const ids = (pub.data?.resources || []).map((r) => r.id);
    const allActive = (pub.data?.resources || []).every((r) => r.status === 'active');
    check('pub-08', 'public directory = active seeded listings only', '200, every row active, seeded paused id 7 absent, active seeded ids 1-6,8,9 present', pub.status === 200 && allActive && !ids.includes(7) && [1, 2, 3, 4, 5, 6, 8, 9].every((i) => ids.includes(i)), `HTTP ${pub.status} ids=${JSON.stringify(ids)} allActive=${allActive}`);
    const pre = await api('GET', `/api/resources?q=${token}&limit=100`);
    check('pub-09', 'test label unique before creation', `public search q=${token} -> total 0`, pre.status === 200 && pre.data?.total === 0, `HTTP ${pre.status} total=${pre.data?.total}`);
  }

  // ---------- 2. Login / me / dashboard for all six demo roles ----------
  for (const acct of DEMO) {
    const login = await api('POST', '/api/auth/login', { body: { email: acct.email, password: acct.password } });
    const u = login.data?.user;
    const cookieOk = /rb_session=/.test(login.setCookie) && /HttpOnly/i.test(login.setCookie) && /SameSite=Lax/i.test(login.setCookie);
    const okLogin = login.status === 200 && u?.email === acct.email && u?.role === acct.role && u?.status === 'active' && typeof login.data?.token === 'string' && login.data.token.length > 10;
    check(`auth-${acct.key}`, `login ${acct.key} (${acct.role})`, `200 user ${acct.email} role=${acct.role} status=active, bearer token + HttpOnly rb_session cookie`, okLogin && cookieOk, `HTTP ${login.status} user=${snippet(u, 200)} cookieFlags=${cookieOk}`);
    if (!okLogin) {
      check(`dash-${acct.key}`, `dashboard ${acct.key}`, '200 role-scoped dashboard', null, `BLOCKED: login failed HTTP ${login.status} ${snippet(login.data ?? login.text, 220)}`);
      continue;
    }
    const cookiePair = (login.setCookie.split(';')[0] || '').trim();
    sessions.set(acct.key, { token: login.data.token, cookie: cookiePair, user: u });

    const me = await api('GET', '/api/auth/me', { token: login.data.token });
    check(`me-${acct.key}`, `GET /api/auth/me ${acct.key}`, `200 same user role=${acct.role}`, me.status === 200 && me.data?.user?.email === acct.email && me.data?.user?.role === acct.role, `HTTP ${me.status} ${snippet(me.data?.user, 200)}`);

    const dash = await api('GET', '/api/dashboard', { token: login.data.token });
    const c = dash.data?.counts || {};
    const dashOk = dash.status === 200 && dash.data?.role === acct.role && dash.data?.savingsIsEstimate === true && typeof dash.data?.estimatedSavingsBdtPoisha === 'number' && Array.isArray(dash.data?.recentBookings) && c.bookings && ['pending', 'approved', 'rejected', 'cancelled'].every((k) => typeof c.bookings[k] === 'number');
    check(`dash-${acct.key}`, `GET /api/dashboard ${acct.key}`, `200 role=${acct.role}, booking counts[4], savingsIsEstimate=true`, dashOk, `HTTP ${dash.status} counts=${snippet(c, 240)} estSavingsPoisha=${dash.data?.estimatedSavingsBdtPoisha}`);

    if (acct.key === 'admin') {
      const users = await api('GET', '/api/admin/users', { token: login.data.token });
      const emails = (users.data?.users || []).map((x) => x.email);
      const leak = JSON.stringify(users.data || {}).includes('password_hash') || JSON.stringify(users.data || {}).includes('password_salt');
      check('admin-01', 'admin user list', '200 includes all 6 demo emails, no password_hash/salt', users.status === 200 && DEMO.every((a) => emails.includes(a.email)) && !leak, `HTTP ${users.status} n=${emails.length} leak=${leak} emails=${emails.join(',')}`);
      const queue = await api('GET', '/api/admin/moderation', { token: login.data.token });
      check('admin-02', 'admin moderation queue', '200 with pendingResources/suspendedResources/pendingBookings/openProposals arrays', queue.status === 200 && ['pendingResources', 'suspendedResources', 'pendingBookings', 'openProposals'].every((k) => Array.isArray(queue.data?.[k])), `HTTP ${queue.status} sizes=${snippet(Object.fromEntries(Object.entries(queue.data || {}).map(([k, v]) => [k, Array.isArray(v) ? v.length : typeof v])), 200)}`);
    }
    if (acct.key === 'moderator') {
      const queue = await api('GET', '/api/admin/moderation', { token: login.data.token });
      check('mod-01', 'moderator moderation queue', '200 with pendingResources/suspendedResources/pendingBookings/openProposals arrays', queue.status === 200 && ['pendingResources', 'suspendedResources', 'pendingBookings', 'openProposals'].every((k) => Array.isArray(queue.data?.[k])), `HTTP ${queue.status} ${snippet(Object.fromEntries(Object.entries(queue.data || {}).map(([k, v]) => [k, Array.isArray(v) ? v.length : typeof v])), 200)}`);
    }
    if (acct.role === 'provider') {
      const mine = await api('GET', '/api/resources?mine=1&limit=100', { token: login.data.token });
      const rows = mine.data?.resources || [];
      check(`mine-${acct.key}`, `provider own listings scoped ${acct.key}`, '200, every row provider_id = own id, >=1 seeded listing', mine.status === 200 && rows.length >= 1 && rows.every((r) => r.provider_id === u.id), `HTTP ${mine.status} n=${rows.length} ids=${JSON.stringify(rows.map((r) => r.id))} ownId=${u.id}`);
    }
    if (acct.role === 'requester') {
      const bk = await api('GET', '/api/bookings', { token: login.data.token });
      const rows = bk.data?.bookings || [];
      check(`bk-scope-${acct.key}`, `requester bookings scoped ${acct.key}`, '200, every booking requester_id = own id', bk.status === 200 && Array.isArray(bk.data?.bookings) && rows.every((b) => b.requester_id === u.id), `HTTP ${bk.status} n=${rows.length} ownId=${u.id}`);
      const pr = await api('GET', '/api/proposals', { token: login.data.token });
      const prows = pr.data?.proposals || [];
      check(`pr-scope-${acct.key}`, `requester proposals scoped ${acct.key}`, '200, every proposal requester_id = own id', pr.status === 200 && Array.isArray(pr.data?.proposals) && prows.every((p) => p.requester_id === u.id), `HTTP ${pr.status} n=${prows.length} ownId=${u.id}`);
    }
  }
  // Cookie-session proof (provider) + logout revocation proof (provider2, not needed later).
  {
    const prov = sessions.get('provider');
    if (prov?.cookie) {
      const me = await api('GET', '/api/auth/me', { cookie: prov.cookie });
      check('auth-cookie-01', 'cookie session GET /api/auth/me (provider)', '200 role=provider via rb_session cookie', me.status === 200 && me.data?.user?.role === 'provider', `HTTP ${me.status} ${snippet(me.data?.user, 160)}`);
    } else check('auth-cookie-01', 'cookie session GET /api/auth/me (provider)', 'provider cookie captured at login', null, 'BLOCKED: no cookie captured');
    const p2 = sessions.get('provider2');
    if (p2) {
      const out = await api('POST', '/api/auth/logout', { token: p2.token, body: {} });
      const after = await api('GET', '/api/auth/me', { token: p2.token });
      check('auth-logout-01', 'logout revokes session (provider2)', 'logout 200, subsequent /me 401', out.status === 200 && after.status === 401, `logout HTTP ${out.status}, /me-after HTTP ${after.status}`);
      sessions.delete('provider2');
    }
  }

  const provS = sessions.get('provider');
  const modS = sessions.get('moderator');
  const adminS = sessions.get('admin');
  const reqS = sessions.get('requester');
  const req2S = sessions.get('requester2');
  const actorsOk = provS && modS && reqS && req2S;
  if (!actorsOk) {
    for (const [id, name] of [['create-01', 'create listing as provider'], ['mod-activate', 'moderate listing'], ['book-a', 'booking flow'], ['prop-01', 'proposal flow'], ['org-01', 'org+matching+calendar+utilization']]) {
      check(id, name, 'prerequisite demo logins succeed', null, 'BLOCKED: missing provider/moderator/requester/requester2 session');
    }
    return;
  }

  // ---------- 3. Create uniquely labeled listing as provider ----------
  const createBody = {
    title: `[${LABEL}] Synthetic classroom projector (test only)`,
    category: 'equipment',
    description: `[${LABEL}] Synthetic demo listing created by live-smoke.mjs for verification only. Classroom projector training workshop. Do not use.`,
    location: 'Dhaka',
    tags: `projector,classroom,training,${token}`,
    quantity: 1,
    price_per_day_bdt_poisha: 10000,
    market_rate_per_day_bdt_poisha: 20000,
    available_from: AVAIL_FROM,
    available_to: AVAIL_TO,
  };
  const created = await api('POST', '/api/resources', { token: provS.token, body: createBody });
  resourceId = created.data?.resource?.id ?? null;
  check('create-01', 'create listing as provider', '201 status=pending, provider_id=demo provider, quantity=1', created.status === 201 && created.data?.resource?.status === 'pending' && created.data?.resource?.provider_id === provS.user.id && created.data?.resource?.quantity === 1, `HTTP ${created.status} id=${resourceId} ${snippet(created.data?.resource, 300)}`);
  if (!resourceId) {
    check('mod-activate', 'moderate listing', 'listing created', null, 'BLOCKED: creation returned no id');
    return;
  }
  finalListingStatus = 'pending';
  {
    const pubQ = await api('GET', `/api/resources?q=${token}&limit=100`);
    check('create-02', 'pending listing hidden from public search', 'public q=<token> total=0', pubQ.status === 200 && pubQ.data?.total === 0, `HTTP ${pubQ.status} total=${pubQ.data?.total}`);
    const anon = await api('GET', `/api/resources/${resourceId}`);
    check('create-03', 'pending listing anonymous single GET', '404 not_found', anon.status === 404, `HTTP ${anon.status} ${snippet(anon.data ?? anon.text, 160)}`);
    const own = await api('GET', `/api/resources/${resourceId}`, { token: provS.token });
    check('create-04', 'pending listing visible to owner provider', '200 status=pending', own.status === 200 && own.data?.resource?.status === 'pending', `HTTP ${own.status} status=${own.data?.resource?.status}`);
  }

  // ---------- 4. Moderate as moderator (admin queue also verified) ----------
  {
    const mould = await api('GET', '/api/admin/moderation', { token: modS.token });
    check('mod-01b', 'moderator queue contains test listing', `pendingResources includes id=${resourceId}`, mould.status === 200 && (mould.data?.pendingResources || []).some((r) => r.id === resourceId), `HTTP ${mould.status} pendingIds=${JSON.stringify((mould.data?.pendingResources || []).map((r) => r.id))}`);
    if (adminS) {
      const aqueue = await api('GET', '/api/admin/moderation', { token: adminS.token });
      check('mod-02', 'admin queue contains test listing', `pendingResources includes id=${resourceId}`, aqueue.status === 200 && (aqueue.data?.pendingResources || []).some((r) => r.id === resourceId), `HTTP ${aqueue.status} pendingIds=${JSON.stringify((aqueue.data?.pendingResources || []).map((r) => r.id))}`);
    }
    const act = await api('PATCH', `/api/resources/${resourceId}`, { token: modS.token, body: { status: 'active' } });
    check('mod-activate', 'moderator activates listing', '200 status=active', act.status === 200 && act.data?.resource?.status === 'active', `HTTP ${act.status} status=${act.data?.resource?.status} ${snippet(act.data?.error, 160)}`);
    if (act.data?.resource?.status === 'active') finalListingStatus = 'active';
    const pub1 = await api('GET', `/api/resources/${resourceId}`);
    const pubQ = await api('GET', `/api/resources?q=${token}&limit=100`);
    check('mod-03', 'activated listing public', 'single GET 200 active + public search finds id', pub1.status === 200 && pub1.data?.resource?.status === 'active' && (pubQ.data?.resources || []).some((r) => r.id === resourceId), `single HTTP ${pub1.status} status=${pub1.data?.resource?.status}; searchTotal=${pubQ.data?.total}`);
  }
  if (finalListingStatus !== 'active') {
    check('book-a', 'booking flow', 'listing active', null, `BLOCKED: listing status=${finalListingStatus}`);
    return;
  }

  // ---------- 5. Org (seeded, read-only) + matching ----------
  {
    const orgs = await api('GET', '/api/organizations');
    const oids = (orgs.data?.organizations || []).map((o) => o.id);
    check('org-01', 'public organizations list (seeded, read-only)', '200 includes seeded ids 1,2,3', orgs.status === 200 && [1, 2, 3].every((i) => oids.includes(i)), `HTTP ${orgs.status} ids=${JSON.stringify(oids)}`);
    const org1 = await api('GET', '/api/organizations/1');
    check('org-02', 'GET seeded organization 1', '200 Dhaka Community Learning Centre, district=Dhaka, budget_bdt_poisha=5000000', org1.status === 200 && org1.data?.organization?.district === 'Dhaka' && org1.data?.organization?.budget_bdt_poisha === 5000000, `HTTP ${org1.status} ${snippet(org1.data?.organization, 260)}`);

    const mq = new URLSearchParams({ q: token, category: 'equipment', location: 'Dhaka', quantity: '1', start_at: W_START, ends_at: W_END });
    const m = await api('GET', `/api/matches?${mq}`);
    const hit = (m.data?.matches || []).find((x) => x.resource?.id === resourceId);
    check('match-01', 'matching finds test listing (pre-booking)', '200, hit eligible, availableQuantity=1, category breakdown=40, capacity=10, bilingual reasons, estCost=10000 estSavings=10000 (labelled estimate)', m.status === 200 && !!hit && hit.availableQuantity === 1 && hit.breakdown?.category === 40 && hit.breakdown?.capacity === 10 && hit.estimatedCostBdtPoisha === 10000 && hit.estimatedSavingsBdtPoisha === 10000 && hit.savingsIsEstimate === true && (hit.reasons || []).every((r) => r.en && r.bn), `HTTP ${m.status} hit=${hit ? snippet({ score: hit.score, maxScore: hit.maxScore, breakdown: hit.breakdown, availableQuantity: hit.availableQuantity, estimatedCostBdtPoisha: hit.estimatedCostBdtPoisha, estimatedSavingsBdtPoisha: hit.estimatedSavingsBdtPoisha }, 320) : 'ABSENT'}`);
    const oq = new URLSearchParams({ q: token, quantity: '1', start_at: W_START, ends_at: W_END, organization_id: '1' });
    const om = await api('GET', `/api/matches?${oq}`);
    const ohit = (om.data?.matches || []).find((x) => x.resource?.id === resourceId);
    check('match-02', 'matching with seeded organization_id=1', '200 organization.id=1 echoed, hit present, maxScore=150 (objectives+budget supplied)', om.status === 200 && om.data?.organization?.id === 1 && !!ohit && ohit.maxScore === 150, `HTTP ${om.status} org=${om.data?.organization?.id} hitScore=${ohit?.score} maxScore=${ohit?.maxScore} objectivesPts=${ohit?.breakdown?.objectives} budgetPts=${ohit?.breakdown?.budget}`);
  }

  // ---------- 6. Bookings: approve A, conflict on B approve, reject B, conflict on C create ----------
  {
    const a = await api('POST', '/api/bookings', { token: reqS.token, body: { resource_id: resourceId, start_at: W_START, ends_at: W_END, quantity: 1, purpose: `[${LABEL}] Booking A - approval-path smoke test` } });
    bookingAId = a.data?.booking?.id ?? null;
    check('book-a', 'requester creates booking A', '201 status=pending provider=demo provider, estimates labelled', a.status === 201 && a.data?.booking?.status === 'pending' && a.data?.booking?.provider_id === provS.user.id && a.data?.savingsIsEstimate === true, `HTTP ${a.status} id=${bookingAId} ${snippet(a.data?.booking, 260)}`);
    const b = await api('POST', '/api/bookings', { token: req2S.token, body: { resource_id: resourceId, start_at: W_START, ends_at: W_END, quantity: 1, purpose: `[${LABEL}] Booking B - rival pending smoke test` } });
    bookingBId = b.data?.booking?.id ?? null;
    check('book-b', 'requester2 creates rival booking B (both pending may coexist)', '201 status=pending (pending does not reserve)', b.status === 201 && b.data?.booking?.status === 'pending', `HTTP ${b.status} id=${bookingBId} ${snippet(b.data?.booking, 220)}`);

    if (bookingAId) {
      const ap = await api('PATCH', `/api/bookings/${bookingAId}`, { token: provS.token, body: { action: 'approve', note: `[${LABEL}] approved by owning provider smoke test` } });
      check('book-a-approve', 'owning provider approves booking A', '200 status=approved', ap.status === 200 && ap.data?.booking?.status === 'approved', `HTTP ${ap.status} status=${ap.data?.booking?.status} ${snippet(ap.data?.error, 160)}`);
    } else check('book-a-approve', 'owning provider approves booking A', 'booking A created', null, 'BLOCKED: no booking A id');

    if (bookingBId) {
      const conflict = await api('PATCH', `/api/bookings/${bookingBId}`, { token: provS.token, body: { action: 'approve', note: `[${LABEL}] rival approval should conflict` } });
      check('book-b-conflict', 'approving rival B after A approved -> conflict', '409 error.code=overlap, no state change', conflict.status === 409 && conflict.data?.error?.code === 'overlap', `HTTP ${conflict.status} ${snippet(conflict.data, 260)}`);
      const list = await api('GET', `/api/bookings?resource_id=${resourceId}`, { token: provS.token });
      const brow = (list.data?.bookings || []).find((x) => x.id === bookingBId);
      check('book-b-pending', 'booking B stays pending after 409', 'provider-scoped list shows B status=pending', list.status === 200 && brow?.status === 'pending', `HTTP ${list.status} B=${snippet(brow, 220)}`);
      const rej = await api('PATCH', `/api/bookings/${bookingBId}`, { token: provS.token, body: { action: 'reject', note: `[${LABEL}] rejected after overlap conflict smoke test` } });
      check('book-b-reject', 'owning provider rejects booking B', '200 status=rejected', rej.status === 200 && rej.data?.booking?.status === 'rejected', `HTTP ${rej.status} status=${rej.data?.booking?.status}`);
    } else {
      check('book-b-conflict', 'approving rival B', 'booking B created', null, 'BLOCKED: no booking B id');
      check('book-b-reject', 'reject booking B', 'booking B created', null, 'BLOCKED: no booking B id');
    }

    const c = await api('POST', '/api/bookings', { token: req2S.token, body: { resource_id: resourceId, start_at: W_START, ends_at: W_END, quantity: 1, purpose: `[${LABEL}] Booking C - create-overlap smoke test` } });
    bookingCId = c.data?.booking?.id ?? null;
    check('book-c-conflict', 'creating booking C over approved capacity -> conflict', '409 error.code=overlap (no row created)', c.status === 409 && c.data?.error?.code === 'overlap' && !bookingCId, `HTTP ${c.status} id=${bookingCId} ${snippet(c.data, 260)}`);
    if (bookingCId) { // unexpected: immediately reject our own stray test booking so nothing lingers pending
      const rej = await api('PATCH', `/api/bookings/${bookingCId}`, { token: provS.token, body: { action: 'reject', note: `[${LABEL}] stray booking C rejected by smoke cleanup` } });
      console.log(`[CLEANUP] stray booking C ${bookingCId} rejected -> HTTP ${rej.status} status=${rej.data?.booking?.status}`);
    }

    const cal = await api('GET', `/api/resources/${resourceId}/availability?from=${encodeURIComponent(CAL_FROM)}&to=${encodeURIComponent(CAL_TO)}`);
    const days = cal.data?.days || [];
    check('cal-01', 'availability calendar (3 UTC day buckets)', '200 totalQuantity=1, remaining [1,0,1] peak [0,1,0] around approved day', cal.status === 200 && cal.data?.totalQuantity === 1 && days.length === 3 && days.map((d) => d.remainingQuantity).join(',') === '1,0,1' && days.map((d) => d.peakBookedQuantity).join(',') === '0,1,0', `HTTP ${cal.status} days=${snippet(days.map((d) => ({ date: d.date, peak: d.peakBookedQuantity, remaining: d.remainingQuantity })), 260)}`);

    const busy = await api('GET', `/api/matches?${new URLSearchParams({ q: token, quantity: '1', start_at: W_START, ends_at: W_END })}`);
    const busyHit = (busy.data?.matches || []).some((x) => x.resource?.id === resourceId);
    const free = await api('GET', `/api/matches?${new URLSearchParams({ q: token, quantity: '1', start_at: W_NEXT_START, ends_at: W_NEXT_END })}`);
    const freeHit = (free.data?.matches || []).find((x) => x.resource?.id === resourceId);
    check('match-03', 'matching excludes fully-booked window, includes disjoint next day', 'busy window: id ABSENT; next-day window: id present availableQuantity=1', busy.status === 200 && !busyHit && free.status === 200 && freeHit?.availableQuantity === 1, `busyHit=${busyHit} nextDayHit=${freeHit ? 'score=' + freeHit.score + ' avail=' + freeHit.availableQuantity : 'ABSENT'}`);
  }

  // ---------- 7. Proposal and acceptance ----------
  {
    const p = await api('POST', '/api/proposals', { token: reqS.token, body: { title: `[${LABEL}] Proposal for synthetic projector`, message: `[${LABEL}] Smoke-test proposal addressed to the listing provider.`, provider_id: provS.user.id, resource_id: resourceId, needed_by: W_END, budget_bdt_poisha: 10000 } });
    proposalId = p.data?.proposal?.id ?? null;
    check('prop-01', 'requester creates proposal for test listing', '201 status=open provider_id=demo provider resource_id=test listing', p.status === 201 && p.data?.proposal?.status === 'open' && p.data?.proposal?.provider_id === provS.user.id && p.data?.proposal?.resource_id === resourceId, `HTTP ${p.status} id=${proposalId} ${snippet(p.data?.proposal, 260)}`);
    if (proposalId) {
      const acc = await api('PATCH', `/api/proposals/${proposalId}`, { token: provS.token, body: { action: 'accept' } });
      check('prop-accept', 'addressed provider accepts proposal', '200 status=accepted', acc.status === 200 && acc.data?.proposal?.status === 'accepted', `HTTP ${acc.status} status=${acc.data?.proposal?.status} ${snippet(acc.data?.error, 160)}`);
    } else check('prop-accept', 'addressed provider accepts proposal', 'proposal created', null, 'BLOCKED: no proposal id');
  }

  // ---------- 8. Utilization + provider dashboard after approval (before pause) ----------
  {
    const u = await api('GET', `/api/stats/utilization?from=${encodeURIComponent(UTIL_FROM)}&to=${encodeURIComponent(UTIL_TO)}`);
    const row = (u.data?.resources || []).find((x) => x.resource_id === resourceId);
    check('util-01', 'utilization includes test listing', '200 savingsIsEstimate=true, row: utilizationPercent=16.67 bookedUnitDays=0.33 capacityUnitDays=2 estSavings=10000', u.status === 200 && u.data?.savingsIsEstimate === true && !!row && row.utilizationPercent === 16.67 && row.bookedUnitDays === 0.33 && row.capacityUnitDays === 2 && row.estimatedSavingsBdtPoisha === 10000, `HTTP ${u.status} row=${snippet(row, 280)} totals=${snippet(u.data?.totals, 160)}`);
    const dash = await api('GET', '/api/dashboard', { token: provS.token });
    check('dash-after-01', 'provider dashboard after approval', '200 approved>=1 (own scope), resources>=5 (4 seeded + test), savingsIsEstimate=true', dash.status === 200 && dash.data?.counts?.bookings?.approved >= 1 && dash.data?.counts?.resources >= 5 && dash.data?.savingsIsEstimate === true, `HTTP ${dash.status} counts=${snippet(dash.data?.counts, 240)} estSavingsPoisha=${dash.data?.estimatedSavingsBdtPoisha}`);
  }

  // ---------- 9. Pause own test listing (archive) ----------
  {
    const pause = await api('PATCH', `/api/resources/${resourceId}`, { token: provS.token, body: { status: 'paused' } });
    pausedDone = pause.status === 200 && pause.data?.resource?.status === 'paused';
    if (pausedDone) finalListingStatus = 'paused';
    check('pause-01', 'owner pauses own test listing', '200 status=paused', pausedDone, `HTTP ${pause.status} status=${pause.data?.resource?.status} ${snippet(pause.data?.error, 160)}`);
    const pubQ = await api('GET', `/api/resources?q=${token}&limit=100`);
    const anon = await api('GET', `/api/resources/${resourceId}`);
    const own = await api('GET', `/api/resources/${resourceId}`, { token: provS.token });
    check('pause-02', 'paused listing not public, still owner-visible', 'public search total=0, anonymous single 404, owner single 200 paused', pubQ.status === 200 && pubQ.data?.total === 0 && anon.status === 404 && own.status === 200 && own.data?.resource?.status === 'paused', `publicTotal=${pubQ.data?.total} anonHTTP=${anon.status} ownerHTTP=${own.status} ownerStatus=${own.data?.resource?.status}`);
  }

  // Logout revocation for provider (final session above is revoked here).
  {
    const out = await api('POST', '/api/auth/logout', { token: provS.token, body: {} });
    const after = await api('GET', '/api/auth/me', { token: provS.token });
    check('auth-logout-02', 'logout revokes session (provider)', 'logout 200, subsequent /me 401', out.status === 200 && after.status === 401, `logout HTTP ${out.status}, /me-after HTTP ${after.status}`);
    sessions.delete('provider');
  }
}

let runtimeError = null;
try {
  await main();
} catch (e) {
  runtimeError = e;
  check('runtime-01', 'script completed without runtime error', 'no exception', false, `${e?.name || 'Error'}: ${e?.message || e}`);
} finally {
  await cleanupListing();
  for (const key of [...sessions.keys()]) await logoutQuiet(key);
}

const endedAt = new Date();
const pass = checks.filter((c) => c.status === 'PASS').length;
const failN = checks.filter((c) => c.status === 'FAIL').length;
const blocked = checks.filter((c) => c.status === 'BLOCKED').length;
console.log('--- SUMMARY ---');
console.log(`base=${BASE}`);
console.log(`label=${LABEL} token=${token}`);
console.log(`created: resourceId=${resourceId ?? 'none'} bookingA=${bookingAId ?? 'none'} bookingB=${bookingBId ?? 'none'} bookingC(should be none)=${bookingCId ?? 'none'} proposal=${proposalId ?? 'none'}`);
console.log(`finalListingStatus=${finalListingStatus} pausedDone=${pausedDone}`);
console.log(`window=${W_START}..${W_END} avail=${AVAIL_FROM}..${AVAIL_TO}`);
console.log(`start=${startedAt.toISOString()} (${dhakaStamp(startedAt)})`);
console.log(`end=${endedAt.toISOString()} (${dhakaStamp(endedAt)}) durationMs=${endedAt - startedAt}`);
console.log(`checks: PASS=${pass} FAIL=${failN} BLOCKED=${blocked} TOTAL=${checks.length}`);
for (const c of checks.filter((x) => x.status !== 'PASS')) {
  console.log(`PROBLEM ${c.status} ${c.id} ${c.name} | expected: ${c.expected} | observed: ${c.observed} | at=${c.atUtc} (${c.atDhaka})`);
}
if (runtimeError) console.log(`runtimeError=${runtimeError.message}`);
console.log(failN === 0 && blocked === 0 && !runtimeError ? 'RESULT: PASS' : 'RESULT: FAIL (see PROBLEMs above)');
process.exitCode = failN === 0 && blocked === 0 && !runtimeError ? 0 : 1;
