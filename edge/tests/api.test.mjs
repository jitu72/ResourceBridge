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
    body: { title: 'Test folding tables', category: 'venue', description: 'For events', location: 'Dhaka', tags: 'tables', quantity: 10, price_per_day_bdt_poisha: 0 },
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

  // Demo judge accounts are protected: admin cannot suspend requester2 (demo).
  const reqDemo2 = await login(env, DEMO.requester2.email, DEMO.requester2.password);
  const suspDemo = await call(env, 'PATCH', '/api/admin/users/' + reqDemo2.user.id, { token: admin.token, body: { status: 'suspended' } });
  assert.equal(suspDemo.status, 403);
  assert.equal(suspDemo.data.error.code, 'protected_demo_account');
  const meDemoStill = await call(env, 'GET', '/api/auth/me', { token: reqDemo2.token });
  assert.equal(meDemoStill.status, 200, 'protected demo account keeps working after failed suspension');

  // A non-demo account can still be suspended; session stops working.
  const reg = await call(env, 'POST', '/api/auth/register', { csrf: false, body: { name: 'Temp Requester', email: 'tempreq@resourcebridge.demo', password: 'TempReqDemo!2026', role: 'requester' } });
  assert.equal(reg.status, 201);
  const tempUser = reg.data.user;
  const tempLogin = await login(env, 'tempreq@resourcebridge.demo', 'TempReqDemo!2026');
  const susp = await call(env, 'PATCH', '/api/admin/users/' + tempUser.id, { token: admin.token, body: { status: 'suspended' } });
  assert.equal(susp.status, 200);
  const meAfter = await call(env, 'GET', '/api/auth/me', { token: tempLogin.token });
  assert.equal(meAfter.status, 401);
});

test('health endpoint reports db connectivity', async () => {
  const env = createTestEnv();
  const h = await call(env, 'GET', '/api/health');
  assert.equal(h.status, 200);
  assert.equal(h.data.ok, true);
  assert.equal(h.data.db, true);
});

test('peak concurrency: disjoint approved bookings do not sum (create+approve whole-day request fits)', async () => {
  const env = createTestEnv();
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const owner = await login(env, DEMO.provider2.email, DEMO.provider2.password); // owns resource 3 (laptops qty 10)
  async function createApprove(start, end, qty) {
    const c = await call(env, 'POST', '/api/bookings', { token: req.token, body: { resource_id: 3, start_at: start, ends_at: end, quantity: qty } });
    assert.equal(c.status, 201, c.text);
    const a = await call(env, 'PATCH', '/api/bookings/' + c.data.booking.id, { token: owner.token, body: { action: 'approve' } });
    assert.equal(a.status, 200, a.text);
    return c.data.booking.id;
  }
  // Morning qty6 + afternoon qty6 are disjoint (touch at 12:00): peak is 6, not 12.
  await createApprove('2027-01-15T09:00:00.000Z', '2027-01-15T12:00:00.000Z', 6);
  await createApprove('2027-01-15T12:00:00.000Z', '2027-01-15T17:00:00.000Z', 6);
  // Whole-day qty5 would make peak 6+5=11 > 10 at some instant: atomic create rejects.
  const tooBig = await call(env, 'POST', '/api/bookings', {
    token: req.token,
    body: { resource_id: 3, start_at: '2027-01-15T08:00:00.000Z', ends_at: '2027-01-15T18:00:00.000Z', quantity: 5 },
  });
  assert.equal(tooBig.status, 409);
  assert.equal(tooBig.data.error.code, 'overlap');
  // Whole-day qty4 fits exactly at peak: 6+4=10. Old sum logic (12+4) wrongly rejected this.
  const fitsId = await createApprove('2027-01-15T08:00:00.000Z', '2027-01-15T18:00:00.000Z', 4);
  assert.ok(fitsId > 0);
});

test('race: concurrent approvals of rival pending bookings - exactly one wins atomically', async () => {
  const env = createTestEnv();
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const req2 = await login(env, DEMO.requester2.email, DEMO.requester2.password);
  const prov = await login(env, DEMO.provider.email, DEMO.provider.password); // owns hall qty1
  const mk = async (token) => {
    const c = await call(env, 'POST', '/api/bookings', { token: token, body: { resource_id: 1, start_at: '2027-02-02T10:00:00.000Z', ends_at: '2027-02-02T11:00:00.000Z', quantity: 1 } });
    assert.equal(c.status, 201, c.text);
    return c.data.booking.id;
  };
  const idA = await mk(req.token);
  const idB = await mk(req2.token);
  const results = await Promise.all([
    call(env, 'PATCH', '/api/bookings/' + idA, { token: prov.token, body: { action: 'approve' } }),
    call(env, 'PATCH', '/api/bookings/' + idB, { token: prov.token, body: { action: 'approve' } }),
  ]);
  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, [200, 409]);
  const loser = results.find((r) => r.status === 409);
  assert.equal(loser.data.error.code, 'overlap');
  const list = await call(env, 'GET', '/api/bookings?resource_id=1&limit=100', { token: prov.token }).catch(async () => call(env, 'GET', '/api/bookings', { token: prov.token }));
  const mine = (await call(env, 'GET', '/api/bookings', { token: prov.token })).data.bookings.filter((b) => b.resource_id === 1 && b.start_at.startsWith('2027-02-02'));
  assert.equal(mine.filter((b) => b.status === 'approved').length, 1);
  assert.equal(mine.filter((b) => b.status === 'pending').length, 1);
  void list;
});

test('moderation bypass: owner cannot reactivate suspended listing or edit-live without re-moderation', async () => {
  const env = createTestEnv();
  const prov = await login(env, DEMO.provider.email, DEMO.provider.password); // owns resource 2
  const mod = await login(env, DEMO.moderator.email, DEMO.moderator.password);
  const susp = await call(env, 'PATCH', '/api/resources/2', { token: mod.token, body: { status: 'suspended' } });
  assert.equal(susp.status, 200);
  // Bypass chain attempts by owner: suspended->active and suspended->paused must both fail.
  for (const st of ['active', 'paused']) {
    const attempt = await call(env, 'PATCH', '/api/resources/2', { token: prov.token, body: { status: st } });
    assert.equal(attempt.status, 403, 'owner suspended->' + st + ' must be 403');
  }
  const modBack = await call(env, 'PATCH', '/api/resources/2', { token: mod.token, body: { status: 'active' } });
  assert.equal(modBack.status, 200);
  // Bait-and-switch edit on live listing: content change sends it back to pending.
  const edited = await call(env, 'PATCH', '/api/resources/2', { token: prov.token, body: { title: 'Renamed projector hire' } });
  assert.equal(edited.status, 200);
  assert.equal(edited.data.resource.status, 'pending');
  const pub = await call(env, 'GET', '/api/resources?q=Renamed');
  assert.equal(pub.data.resources.length, 0, 'edited listing hidden until re-moderated');
  const reapproved = await call(env, 'PATCH', '/api/resources/2', { token: mod.token, body: { status: 'active' } });
  assert.equal(reapproved.status, 200);
  // Pause then resume-WITH-edits is forbidden; plain resume works.
  const paused = await call(env, 'PATCH', '/api/resources/2', { token: prov.token, body: { status: 'paused' } });
  assert.equal(paused.status, 200);
  const resumeEdit = await call(env, 'PATCH', '/api/resources/2', { token: prov.token, body: { status: 'active', title: 'Sneaky resume edit' } });
  assert.equal(resumeEdit.status, 403);
  const resumed = await call(env, 'PATCH', '/api/resources/2', { token: prov.token, body: { status: 'active' } });
  assert.equal(resumed.status, 200);
  assert.equal(resumed.data.resource.status, 'active');
});

test('resource quantity cannot shrink below peak approved concurrency', async () => {
  const env = createTestEnv();
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const prov = await login(env, DEMO.provider.email, DEMO.provider.password);
  const c = await call(env, 'POST', '/api/bookings', { token: req.token, body: { resource_id: 2, start_at: '2027-03-01T09:00:00.000Z', ends_at: '2027-03-01T12:00:00.000Z', quantity: 3 } });
  assert.equal(c.status, 201);
  const a = await call(env, 'PATCH', '/api/bookings/' + c.data.booking.id, { token: prov.token, body: { action: 'approve' } });
  assert.equal(a.status, 200, a.text);
  const shrink = await call(env, 'PATCH', '/api/resources/2', { token: prov.token, body: { quantity: 2 } });
  assert.equal(shrink.status, 409);
});

test('demo protection: seeded demo resources cannot be hard-deleted; non-demo can', async () => {
  const env = createTestEnv();
  const admin = await login(env, DEMO.admin.email, DEMO.admin.password);
  const delDemo = await call(env, 'DELETE', '/api/resources/2', { token: admin.token });
  assert.equal(delDemo.status, 403);
  assert.equal(delDemo.data.error.code, 'protected_demo_resource');
  const stillThere = await call(env, 'GET', '/api/resources/2');
  assert.equal(stillThere.status, 200);
  const prov = await login(env, DEMO.provider.email, DEMO.provider.password);
  const created = await call(env, 'POST', '/api/resources', { token: prov.token, body: { title: 'Disposable tables', category: 'venue', quantity: 2, price_per_day_bdt_poisha: 1000 } });
  assert.equal(created.status, 201);
  const delNew = await call(env, 'DELETE', '/api/resources/' + created.data.resource.id, { token: admin.token });
  assert.equal(delNew.status, 200);
});

test('roles scoped: moderator cannot approve booking or accept proposal, can cancel/reject', async () => {
  const env = createTestEnv();
  const mod = await login(env, DEMO.moderator.email, DEMO.moderator.password);
  const approveSeeded = await call(env, 'PATCH', '/api/bookings/2', { token: mod.token, body: { action: 'approve' } });
  assert.equal(approveSeeded.status, 403);
  const cancelSeeded = await call(env, 'PATCH', '/api/bookings/2', { token: mod.token, body: { action: 'cancel' } });
  assert.equal(cancelSeeded.status, 200);
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const prop = await call(env, 'POST', '/api/proposals', { token: req.token, body: { title: 'Scoped proposal', resource_id: 2 } });
  assert.equal(prop.status, 201);
  const modAccept = await call(env, 'PATCH', '/api/proposals/' + prop.data.proposal.id, { token: mod.token, body: { action: 'accept' } });
  assert.equal(modAccept.status, 403);
  const modReject = await call(env, 'PATCH', '/api/proposals/' + prop.data.proposal.id, { token: mod.token, body: { action: 'reject' } });
  assert.equal(modReject.status, 200);
});

test('organizations + matching: org district/objectives/budget, actual remaining, estimated savings', async () => {
  const env = createTestEnv();
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const req2 = await login(env, DEMO.requester2.email, DEMO.requester2.password);
  const org = await call(env, 'POST', '/api/organizations', {
    token: req.token,
    body: { name: 'Mirpur Learning Circle', org_type: 'community_centre', district: 'Dhaka', description: 'Weekend classes', shared_objectives: 'projector classroom presentation', budget_bdt_poisha: 1000000 },
  });
  assert.equal(org.status, 201, org.text);
  assert.equal(org.data.organization.budget_bdt_poisha, 1000000);
  const orgId = org.data.organization.id;
  const list = await call(env, 'GET', '/api/organizations?district=Dhaka');
  assert.ok(list.data.organizations.some((o) => o.id === orgId));
  const patchOther = await call(env, 'PATCH', '/api/organizations/' + orgId, { token: req2.token, body: { district: 'Sylhet' } });
  assert.equal(patchOther.status, 403);
  const patchOwner = await call(env, 'PATCH', '/api/organizations/' + orgId, { token: req.token, body: { description: 'Updated description' } });
  assert.equal(patchOwner.status, 200);

  const m = await call(env, 'GET', '/api/matches?organization_id=' + orgId + '&category=equipment&quantity=1&start_at=2027-03-01T09:00:00.000Z&ends_at=2027-03-01T17:00:00.000Z');
  assert.equal(m.status, 200, m.text);
  const top = m.data.matches[0];
  assert.equal(top.resource.id, 2);
  assert.ok(top.breakdown.objectives > 0, 'objective keywords scored');
  assert.equal(top.breakdown.budget, 10);
  assert.equal(top.maxScore, 150);
  assert.equal(top.availableQuantity, 4);
  assert.equal(top.peakBookedQuantity, 0);
  assert.equal(top.estimatedCostBdtPoisha, 50000);
  assert.equal(top.estimatedSavingsBdtPoisha, 30000); // (BDT800 market - BDT500) x 1 x 1 day, estimate
  assert.equal(top.savingsIsEstimate, true);
  assert.equal(m.data.savingsIsEstimate, true);

  // Actual remaining on seeded approved day: projector qty4, 1 approved 2027-01-10.
  const busy = await call(env, 'GET', '/api/matches?q=projector&quantity=1&start_at=2027-01-10T09:00:00.000Z&ends_at=2027-01-10T17:00:00.000Z');
  const proj = busy.data.matches.find((x) => x.resource.id === 2);
  assert.ok(proj);
  assert.equal(proj.peakBookedQuantity, 1);
  assert.equal(proj.availableQuantity, 3);

  // Over a tiny BDT cap the projector is excluded with budget reason server-side.
  const over = await call(env, 'GET', '/api/matches?q=projector&quantity=1&max_budget_bdt_poisha=10000&start_at=2027-03-01T09:00:00.000Z&ends_at=2027-03-01T17:00:00.000Z');
  assert.ok(!over.data.matches.some((x) => x.resource.id === 2), 'over-budget projector excluded');
});

test('availability calendar + utilization + clearly labelled estimated BDT savings', async () => {
  const env = createTestEnv();
  const cal = await call(env, 'GET', '/api/resources/2/availability?from=2027-01-10&to=2027-01-12');
  assert.equal(cal.status, 200, cal.text);
  assert.equal(cal.data.days.length, 2);
  assert.equal(cal.data.days[0].date, '2027-01-10');
  assert.equal(cal.data.days[0].peakBookedQuantity, 1);
  assert.equal(cal.data.days[0].remainingQuantity, 3);
  assert.equal(cal.data.days[1].remainingQuantity, 4);
  const tooLong = await call(env, 'GET', '/api/resources/2/availability?from=2027-01-01&to=2027-04-01');
  assert.equal(tooLong.status, 400);

  const util = await call(env, 'GET', '/api/stats/utilization?from=2027-01-01T00:00:00.000Z&to=2027-02-01T00:00:00.000Z');
  assert.equal(util.status, 200, util.text);
  assert.equal(util.data.savingsIsEstimate, true);
  assert.equal(util.data.estimatedSavingsBdtPoisha, 30000);
  const proj = util.data.resources.find((r) => r.resource_id === 2);
  assert.ok(proj);
  // 8 booked hours = 1/3 unit-day over 4 units x 31 days = 124 unit-days -> 0.27%
  assert.equal(proj.utilizationPercent, 0.27);
  assert.equal(proj.bookedUnitDays, 0.33);

  const req = await login(env, DEMO.requester.email, DEMO.requester.password);
  const dash = await call(env, 'GET', '/api/dashboard', { token: req.token });
  assert.equal(dash.data.estimatedSavingsBdtPoisha, 30000);
  assert.equal(dash.data.savingsIsEstimate, true);
  assert.equal(dash.data.recentBookings[0].estimatedSavingsBdtPoisha >= 0, true);
});
