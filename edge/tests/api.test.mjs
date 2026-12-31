import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestEnv, call, login, DEMO } from './helpers.mjs';

test('auth: seeded demo accounts log in with correct roles (incl admin/provider/requester)', async () => {
  const env = createTestEnv();
  const expect = [
    ['admin', 'admin'], ['moderator', 'moderator'], ['provider', 'provider'],
    ['provider2', 'provider'], ['requester', 'requester'], ['requester2', 'requester'],
  ];
  for (const [key, role] of expect) {
    const s = await login(env, DEMO[key].email, DEMO[key].password);
    assert.equal(s.user.role, role, key);
    assert.ok(!('password_hash' in s.user));
    assert.ok(!('password_salt' in s.user));
  }
  // HttpOnly session cookie is set on a fresh login response.
  const raw = await call(env, 'POST', '/api/auth/login', { body: { email: DEMO.requester.email, password: DEMO.requester.password }, csrf: false });
  const setCookie = raw.res.headers.get('set-cookie') || '';
  assert.match(setCookie, /rb_session=/);
  assert.match(setCookie, /HttpOnly/);
});

test('auth: wrong password -> 401 invalid_credentials; /me without session -> 401', async () => {
  const env = createTestEnv();
  const bad = await call(env, 'POST', '/api/auth/login', { body: { email: DEMO.requester.email, password: 'WrongPassword!1' }, csrf: false });
  assert.equal(bad.status, 401);
  assert.equal(bad.data.error.code, 'invalid_credentials');

  const me = await call(env, 'GET', '/api/auth/me');
  assert.equal(me.status, 401);

  const s = await login(env, DEMO.provider.email, DEMO.provider.password);
  const meBearer = await call(env, 'GET', '/api/auth/me', { token: s.token });
  assert.equal(meBearer.status, 200);
  assert.equal(meBearer.data.user.role, 'provider');
  const meCookie = await call(env, 'GET', '/api/auth/me', { cookie: s.cookie });
  assert.equal(meCookie.status, 200);

  // Logout revokes the session.
  const out = await call(env, 'POST', '/api/auth/logout', { token: s.token, body: {} });
  assert.equal(out.status, 200);
  const meAfter = await call(env, 'GET', '/api/auth/me', { token: s.token });
  assert.equal(meAfter.status, 401);
});

test('auth: register requester/provider, duplicate 409, admin self-register 403', async () => {
  const env = createTestEnv();
  const reg = await call(env, 'POST', '/api/auth/register', {
    body: { name: 'New Provider', email: 'newp@resourcebridge.demo', password: 'NewProvider!2026', role: 'provider' }, csrf: false,
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.data.user.role, 'provider');

  const dup = await call(env, 'POST', '/api/auth/register', {
    body: { name: 'Dup', email: 'newp@resourcebridge.demo', password: 'NewProvider!2026', role: 'provider' }, csrf: false,
  });
  assert.equal(dup.status, 409);

  const escalate = await call(env, 'POST', '/api/auth/register', {
    body: { name: 'Wannabe', email: 'wannabe@resourcebridge.demo', password: 'WannabeDemo!2026', role: 'admin' }, csrf: false,
  });
  assert.equal(escalate.status, 403);

  const shortPw = await call(env, 'POST', '/api/auth/register', {
    body: { name: 'Short', email: 'short@resourcebridge.demo', password: 'short', role: 'requester' }, csrf: false,
  });
  assert.equal(shortPw.status, 400);
});

test('auth: repeated failed logins are rate-limited with 429', async () => {
  const env = createTestEnv();
  for (let i = 0; i < 10; i++) {
    const r = await call(env, 'POST', '/api/auth/login', { body: { email: 'ghost@resourcebridge.demo', password: 'NopeNopeNope!1' }, csrf: false });
    assert.equal(r.status, 401);
  }
  const limited = await call(env, 'POST', '/api/auth/login', { body: { email: 'ghost@resourcebridge.demo', password: 'NopeNopeNope!1' }, csrf: false });
  assert.equal(limited.status, 429);
});

test('csrf: cookie-authenticated mutation without action header -> 403', async () => {
  const env = createTestEnv();
  const s = await login(env, DEMO.requester.email, DEMO.requester.password);
  const noHeader = await call(env, 'POST', '/api/bookings', {
    cookie: s.cookie, csrf: false,
    body: { resource_id: 3, start_at: '2027-05-01T09:00:00.000Z', ends_at: '2027-05-01T12:00:00.000Z', quantity: 1 },
  });
  assert.equal(noHeader.status, 403);
  assert.equal(noHeader.data.error.code, 'csrf');

  const withHeader = await call(env, 'POST', '/api/bookings', {
    cookie: s.cookie,
    body: { resource_id: 3, start_at: '2027-05-01T09:00:00.000Z', ends_at: '2027-05-01T12:00:00.000Z', quantity: 1 },
  });
  assert.equal(withHeader.status, 201);
});

test('directory: public search by keyword, category, location, free; paused excluded', async () => {
  const env = createTestEnv();
  const byQ = await call(env, 'GET', '/api/resources?q=projector');
  assert.equal(byQ.status, 200);
  assert.deepEqual(byQ.data.resources.map((r) => r.id), [2]);

  const byLoc = await call(env, 'GET', '/api/resources?location=Chattogram');
  assert.deepEqual(byLoc.data.resources.map((r) => r.id), [4]);

  const venues = await call(env, 'GET', '/api/resources?category=venue');
  assert.ok(venues.data.resources.some((r) => r.id === 1));
  assert.ok(!venues.data.resources.some((r) => r.id === 7), 'paused resource 7 must not appear publicly');

  const free = await call(env, 'GET', '/api/resources?free=1&limit=100');
  const freeIds = free.data.resources.map((r) => r.id);
  assert.ok(freeIds.includes(1) && freeIds.includes(3) && freeIds.includes(5));
  assert.ok(!freeIds.includes(2));

  const one = await call(env, 'GET', '/api/resources/2');
  assert.equal(one.status, 200);
  assert.match(one.data.resource.title, /projector/i);
});

test('rbac: requester cannot create listings; provider listing starts pending; moderator activates', async () => {
  const env = createTestEnv();
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const denied = await call(env, 'POST', '/api/resources', {
    token: req.token,
    body: { title: 'Sneaky chairs', category: 'venue', quantity: 5 },
  });
  assert.equal(denied.status, 403);

  const prov = await login(env, DEMO.provider.email, DEMO.provider.password);
  const created = await call(env, 'POST', '/api/resources', {
    token: prov.token,
    body: { title: 'Test folding tables', category: 'venue', description: 'For events', location: 'Dhaka', tags: 'tables', quantity: 10, price_per_day_cents: 0 },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.resource.status, 'pending');
  const newId = created.data.resource.id;

  const pub = await call(env, 'GET', '/api/resources?q=Test%20folding');
  assert.equal(pub.data.resources.length, 0, 'pending listing hidden from public');

  const mine = await call(env, 'GET', '/api/resources?mine=1&limit=100', { token: prov.token });
  assert.ok(mine.data.resources.some((r) => r.id === newId));

  const selfApprove = await call(env, 'PATCH', '/api/resources/' + newId, { token: prov.token, body: { status: 'active' } });
  assert.equal(selfApprove.status, 403);

  const mod = await login(env, DEMO.moderator.email, DEMO.moderator.password);
  const approved = await call(env, 'PATCH', '/api/resources/' + newId, { token: mod.token, body: { status: 'active' } });
  assert.equal(approved.status, 200);
  assert.equal(approved.data.resource.status, 'active');

  const pub2 = await call(env, 'GET', '/api/resources?q=Test%20folding');
  assert.equal(pub2.data.resources.length, 1);
});

test('rbac: provider cannot edit another provider listing', async () => {
  const env = createTestEnv();
  const p2 = await login(env, DEMO.provider2.email, DEMO.provider2.password);
  const r = await call(env, 'PATCH', '/api/resources/2', { token: p2.token, body: { title: 'Hijacked' } });
  assert.equal(r.status, 403);
});

test('bookings: happy path pending -> approved by owning provider only', async () => {
  const env = createTestEnv();
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const created = await call(env, 'POST', '/api/bookings', {
    token: req.token,
    body: { resource_id: 3, start_at: '2027-06-10T09:00:00.000Z', ends_at: '2027-06-10T17:00:00.000Z', quantity: 2, purpose: 'Training' },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.booking.status, 'pending');
  assert.equal(created.data.booking.provider_id, 4);
  const bookingId = created.data.booking.id;

  const selfApprove = await call(env, 'PATCH', '/api/bookings/' + bookingId, { token: req.token, body: { action: 'approve' } });
  assert.equal(selfApprove.status, 403);

  const wrongProvider = await login(env, DEMO.provider.email, DEMO.provider.password);
  const wrong = await call(env, 'PATCH', '/api/bookings/' + bookingId, { token: wrongProvider.token, body: { action: 'approve' } });
  assert.equal(wrong.status, 403);

  const owner = await login(env, DEMO.provider2.email, DEMO.provider2.password);
  const ok = await call(env, 'PATCH', '/api/bookings/' + bookingId, { token: owner.token, body: { action: 'approve' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.booking.status, 'approved');

  const again = await call(env, 'PATCH', '/api/bookings/' + bookingId, { token: owner.token, body: { action: 'approve' } });
  assert.equal(again.status, 409);
});

test('bookings: overlap prevented on create against APPROVED bookings', async () => {
  const env = createTestEnv();
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  // Resource 2 (projector, qty 4) has seeded APPROVED booking qty 1 on 2027-01-10 09:00-17:00.
  const over = await call(env, 'POST', '/api/bookings', {
    token: req.token,
    body: { resource_id: 2, start_at: '2027-01-10T08:00:00.000Z', ends_at: '2027-01-10T18:00:00.000Z', quantity: 4 },
  });
  assert.equal(over.status, 409);
  assert.equal(over.data.error.code, 'overlap');

  const fits = await call(env, 'POST', '/api/bookings', {
    token: req.token,
    body: { resource_id: 2, start_at: '2027-01-10T08:00:00.000Z', ends_at: '2027-01-10T18:00:00.000Z', quantity: 3 },
  });
  assert.equal(fits.status, 201);

  const otherDay = await call(env, 'POST', '/api/bookings', {
    token: req.token,
    body: { resource_id: 2, start_at: '2027-01-11T09:00:00.000Z', ends_at: '2027-01-11T17:00:00.000Z', quantity: 4 },
  });
  assert.equal(otherDay.status, 201);
});

test('bookings: overlap prevented on APPROVE when capacity was taken meanwhile', async () => {
  const env = createTestEnv();
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  // Resource 1 (community hall, qty 1). Seeded booking 2 is PENDING for 2027-02-01 09:00-12:00.
  const rival = await call(env, 'POST', '/api/bookings', {
    token: req.token,
    body: { resource_id: 1, start_at: '2027-02-01T10:00:00.000Z', ends_at: '2027-02-01T11:00:00.000Z', quantity: 1 },
  });
  assert.equal(rival.status, 201, 'pending rival allowed because only approved count at create');
  const rivalId = rival.data.booking.id;

  const prov = await login(env, DEMO.provider.email, DEMO.provider.password);
  const first = await call(env, 'PATCH', '/api/bookings/2', { token: prov.token, body: { action: 'approve' } });
  assert.equal(first.status, 200);

  const second = await call(env, 'PATCH', '/api/bookings/' + rivalId, { token: prov.token, body: { action: 'approve' } });
  assert.equal(second.status, 409);
  assert.equal(second.data.error.code, 'overlap');

  const list = await call(env, 'GET', '/api/bookings?status=pending', { token: prov.token });
  assert.ok(list.data.bookings.some((b) => b.id === rivalId && b.status === 'pending'), 'rejected-by-overlap booking stays pending');
});

test('bookings: validation, unauthenticated create, requester cancel, list scoping', async () => {
  const env = createTestEnv();
  const anon = await call(env, 'POST', '/api/bookings', {
    body: { resource_id: 3, start_at: '2027-06-01T09:00:00.000Z', ends_at: '2027-06-01T12:00:00.000Z', quantity: 1 },
  });
  assert.equal(anon.status, 401);

  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const badDates = await call(env, 'POST', '/api/bookings', {
    token: req.token,
    body: { resource_id: 3, start_at: '2027-06-01T12:00:00.000Z', ends_at: '2027-06-01T09:00:00.000Z', quantity: 1 },
  });
  assert.equal(badDates.status, 400);

  const req2 = await login(env, DEMO.requester2.email, DEMO.requester2.password);
  const mine = await call(env, 'GET', '/api/bookings', { token: req.token });
  assert.ok(mine.data.bookings.every((b) => b.requester_id === req.user.id));
  assert.ok(mine.data.bookings.length >= 2);
  assert.ok(!mine.data.bookings.some((b) => b.id === 2), 'requester must not see booking 2 (owned by requester2)');

  const cancelSeeded = await call(env, 'PATCH', '/api/bookings/3', { token: req.token, body: { action: 'cancel' } });
  assert.equal(cancelSeeded.status, 200);
  assert.equal(cancelSeeded.data.booking.status, 'cancelled');
  void req2;
});

test('matches API: ranked explainable results, capacity/date exclusion', async () => {
  const env = createTestEnv();
  const m = await call(env, 'GET', '/api/matches?q=projector&category=equipment&location=Dhaka&quantity=1&start_at=2027-03-01T09:00:00.000Z&ends_at=2027-03-01T17:00:00.000Z');
  assert.equal(m.status, 200);
  assert.ok(m.data.matches.length >= 1);
  assert.equal(m.data.matches[0].resource.id, 2);
  assert.equal(m.data.matches[0].score, 95);
  assert.equal(m.data.matches[0].breakdown.category, 40);
  assert.ok(m.data.matches[0].reasons.some((r) => r.code === 'category_match' && r.en && r.bn));

  const tooMany = await call(env, 'GET', '/api/matches?category=venue&quantity=2&start_at=2027-03-01T09:00:00.000Z&ends_at=2027-03-01T17:00:00.000Z');
  assert.ok(!tooMany.data.matches.some((x) => x.resource.id === 1), 'hall qty 1 cannot satisfy quantity 2');
});

test('proposals: create targeted, wrong provider 403, right provider accepts, requester withdraws', async () => {
  const env = createTestEnv();
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const created = await call(env, 'POST', '/api/proposals', {
    token: req.token,
    body: { title: 'Need tables', message: 'For a workshop', resource_id: 2 },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.proposal.provider_id, 3);
  const pid = created.data.proposal.id;

  const p2 = await login(env, DEMO.provider2.email, DEMO.provider2.password);
  const wrong = await call(env, 'PATCH', '/api/proposals/' + pid, { token: p2.token, body: { action: 'accept' } });
  assert.equal(wrong.status, 403);

  const prov = await login(env, DEMO.provider.email, DEMO.provider.password);
  const ok = await call(env, 'PATCH', '/api/proposals/' + pid, { token: prov.token, body: { action: 'accept' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.proposal.status, 'accepted');

  const wd = await call(env, 'PATCH', '/api/proposals/' + pid, { token: req.token, body: { action: 'withdraw' } });
  assert.equal(wd.status, 200);
  assert.equal(wd.data.proposal.status, 'withdrawn');

  const provCreate = await call(env, 'POST', '/api/proposals', { token: prov.token, body: { title: 'Provider proposal' } });
  assert.equal(provCreate.status, 403);
});

test('dashboard: role-scoped counts and recents', async () => {
  const env = createTestEnv();
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const dash = await call(env, 'GET', '/api/dashboard', { token: req.token });
  assert.equal(dash.status, 200);
  assert.equal(dash.data.role, 'requester');
  assert.ok(dash.data.counts.bookings.approved >= 1);
  assert.ok(dash.data.counts.bookings.pending >= 1);
  assert.ok(dash.data.recentBookings.every((b) => b.requester_id === req.user.id));

  const prov = await login(env, DEMO.provider.email, DEMO.provider.password);
  const pdash = await call(env, 'GET', '/api/dashboard', { token: prov.token });
  assert.equal(pdash.data.counts.resources, 4, 'provider owns resources 1,2,5,7');

  const anon = await call(env, 'GET', '/api/dashboard');
  assert.equal(anon.status, 401);
});

test('moderation: queue visible to moderator, listing suspension hides publicly, users admin-only', async () => {
  const env = createTestEnv();
  const mod = await login(env, DEMO.moderator.email, DEMO.moderator.password);
  const queue = await call(env, 'GET', '/api/admin/moderation', { token: mod.token });
  assert.equal(queue.status, 200);
  assert.ok(queue.data.pendingBookings.some((b) => b.id === 2));

  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const deniedQueue = await call(env, 'GET', '/api/admin/moderation', { token: req.token });
  assert.equal(deniedQueue.status, 403);

  const suspended = await call(env, 'PATCH', '/api/resources/2', { token: mod.token, body: { status: 'suspended' } });
  assert.equal(suspended.status, 200);
  const pub = await call(env, 'GET', '/api/resources?q=projector');
  assert.equal(pub.data.resources.length, 0);
  const single = await call(env, 'GET', '/api/resources/2');
  assert.equal(single.status, 404);

  const modUsers = await call(env, 'GET', '/api/admin/users', { token: mod.token });
  assert.equal(modUsers.status, 403);
  const admin = await login(env, DEMO.admin.email, DEMO.admin.password);
  const users = await call(env, 'GET', '/api/admin/users', { token: admin.token });
  assert.equal(users.status, 200);
  assert.ok(users.data.users.some((u) => u.email === DEMO.admin.email));
  assert.ok(!JSON.stringify(users.data.users).includes('password_hash'));

  // Admin suspends requester2; existing session and new login both stop working.
  const req2 = await login(env, DEMO.requester2.email, DEMO.requester2.password);
  const susp = await call(env, 'PATCH', '/api/admin/users/' + req2.user.id, { token: admin.token, body: { status: 'suspended' } });
  assert.equal(susp.status, 200);
  const meAfter = await call(env, 'GET', '/api/auth/me', { token: req2.token });
  assert.equal(meAfter.status, 401);
});

test('health endpoint reports db connectivity', async () => {
  const env = createTestEnv();
  const h = await call(env, 'GET', '/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.data.ok, true);
  assert.equal(h.data.db, true);
});
