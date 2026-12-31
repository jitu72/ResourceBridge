// Regression tests for the observed UI/domain gaps fixed in this pass:
// brand tagline + Bangladesh audiences, directory-first landing, authorized
// row buttons (no unusable cancel/withdraw), Activate label, CSP-safe styles,
// small-screen table wrapping, judge quick sign-in via the real login
// endpoint, polytechnic/business org types (fresh schema + D1 migration),
// and the optional idempotent synthetic seed supplement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createTestEnv, call, login, DEMO } from './helpers.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const schemaSql = readFileSync(join(root, 'schema.sql'), 'utf8');
const migrationSql = readFileSync(join(root, 'migrations', '0001_add_polytechnic_business_org_types.sql'), 'utf8');
const supplementSql = readFileSync(join(root, 'seed-supplement.sql'), 'utf8');

test('landing: brand tagline + Bangladesh audiences, directory above How-it-works, selectors intact', async () => {
  const env = createTestEnv();
  const home = await call(env, 'GET', '/');
  assert.equal(home.status, 200);
  assert.ok(home.text.includes('Share Resources. Build Partnerships.'), 'exact EN tagline in landing HTML');
  for (const audience of ['universities', 'polytechnics', 'NGOs', 'businesses']) {
    assert.ok(home.text.includes(audience), 'landing mentions audience: ' + audience);
  }
  const dirIdx = home.text.indexOf('id="directory"');
  const howIdx = home.text.indexOf('id="howH"');
  assert.ok(dirIdx > -1 && howIdx > -1, 'directory and how-it-works sections present');
  assert.ok(dirIdx < howIdx, 'useful directory listings appear above generic explanation');
  for (const needle of ['id="homeSearch"', 'id="homeQ"', 'id="homeCat"', 'id="homeLoc"', 'id="homeResults"', 'id="dirH"', 'id="langToggle"']) {
    assert.ok(home.text.includes(needle), 'selector kept intact: ' + needle);
  }

  const js = await call(env, 'GET', '/assets/app.js');
  assert.ok(js.text.includes('heroTitle:"Share Resources. Build Partnerships."'), 'EN heroTitle is the exact tagline');
  assert.ok(js.text.includes('heroTitle:"সম্পদ ভাগ করুন। অংশীদারিত্ব গড়ুন।"'), 'BN heroTitle is the tagline translation');
  for (const bnWord of ['বিশ্ববিদ্যালয়', 'পলিটেকনিক', 'এনজিও', 'ব্যবসা প্রতিষ্ঠান']) {
    assert.ok(js.text.includes(bnWord), 'BN heroSub mentions audience: ' + bnWord);
  }
});

test('/docs: tagline, audiences, quick sign-in, org types, migration + supplement instructions', async () => {
  const env = createTestEnv();
  const docs = await call(env, 'GET', '/docs');
  assert.equal(docs.status, 200);
  assert.ok(docs.text.includes('Share Resources. Build Partnerships.'), 'tagline in /docs');
  assert.ok(docs.text.includes('সম্পদ ভাগ করুন। অংশীদারিত্ব গড়ুন।'), 'BN tagline in /docs');
  for (const needle of ['universities', 'polytechnics', 'NGOs', 'businesses', 'polytechnic', 'business', 'Quick sign-in for judges', 'POST /api/auth/login', '0001_add_polytechnic_business_org_types.sql', 'seed-supplement.sql', 'edge/migrations/']) {
    assert.ok(docs.text.includes(needle), '/docs missing: ' + needle);
  }
  assert.ok(docs.text.includes('class="table-wrap"'), 'static /docs tables wrapped for small screens');
});

test('activate label is a verb; no inline styles (CSP); tables wrapped; small-screen CSS', async () => {
  const env = createTestEnv();
  const js = (await call(env, 'GET', '/assets/app.js')).text;
  assert.ok(js.includes('activate:"Activate"'), 'EN activate button label');
  assert.ok(js.includes('activate:"সক্রিয় করুন"'), 'BN activate button label');
  assert.ok(!js.includes('activate:"Listing is now active."'), 'old sentence-as-label bug gone (EN)');
  assert.ok(!js.includes('activate:"তালিকা এখন সক্রিয়।"'), 'old sentence-as-label bug gone (BN)');
  assert.ok(!js.includes('style="'), 'no inline style attributes in client JS (CSP style-src self)');
  assert.ok(js.includes('class="table-wrap"'), 'generated tables wrapped in scrollable containers');
  assert.ok(js.includes('class="w\''), 'score bar uses width classes, not inline style');
  assert.ok(!js.includes('<i style='), 'score bar inline width removed');

  for (const path of ['/', '/app', '/docs']) {
    const page = await call(env, 'GET', path);
    assert.ok(!/\sstyle="/.test(page.text), 'no inline style attribute in ' + path + ' (CSP)');
  }

  const css = (await call(env, 'GET', '/assets/styles.css')).text;
  assert.ok(css.includes('.table-wrap') && css.includes('overflow-x:auto'), 'table-wrap scrolls horizontally');
  assert.ok(css.includes('.scorebar>i.w50{width:50%}'), 'scorebar bucket widths live in CSS');
  assert.ok(css.includes('@media (max-width:640px)'), 'small-screen rules present');
});

test('row buttons mirror server authorization (no unusable cancel/withdraw/accept)', async () => {
  const env = createTestEnv();
  const js = (await call(env, 'GET', '/assets/app.js')).text;
  for (const needle of [
    'canCancelBooking', 'canApproveRejectBooking', 'isBookingProviderOwner',
    'Number(b.requester_id)===Number(user.id)',
    'canAcceptProposal', 'canRejectProposal', 'canWithdrawProposal', 'isTargetProvider',
    'p.provider_id!=null', 'Number(p.requester_id)===Number(user.id)',
    'canPauseResume',
    'bkf.hidden=user.role!=="requester"', 'prf.hidden=user.role!=="requester"',
  ]) {
    assert.ok(js.includes(needle), 'authorized-button logic present: ' + needle);
  }
  // Old unconditional rendering patterns must be gone.
  assert.ok(!js.includes('if(b.status==="pending"||b.status==="approved")'), 'cancel no longer shown to every role/object');
  assert.ok(!js.includes('if(p.status==="open"||p.status==="accepted")'), 'withdraw no longer shown to every role/object');
  assert.ok(!js.includes('if(p.status==="open"&&user.role==="provider")'), 'accept no longer shown to any provider');

  // Server side of the same rule, for the seeded unaddressed proposal (#2,
  // requester 6, provider NULL): provider 3 must get 403 on accept/reject/
  // withdraw — which is why the UI now hides those buttons for that object.
  const prov = await login(env, DEMO.provider.email, DEMO.provider.password);
  for (const action of ['accept', 'reject', 'withdraw']) {
    const r = await call(env, 'PATCH', '/api/proposals/2', { token: prov.token, body: { action } });
    assert.equal(r.status, 403, 'provider ' + action + ' on unaddressed proposal 2 must be 403');
  }
  const ownerReq = await login(env, DEMO.requester2.email, DEMO.requester2.password);
  const wd = await call(env, 'PATCH', '/api/proposals/2', { token: ownerReq.token, body: { action: 'withdraw' } });
  assert.equal(wd.status, 200, 'requester owner can still withdraw own proposal');
});

test('quick sign-in: one real-login button per pre-created judge account; manual login preserved', async () => {
  const env = createTestEnv();
  const app = await call(env, 'GET', '/app');
  assert.equal(app.status, 200);
  assert.ok(app.text.includes('id="quickLogin"'), 'quick-login panel present');
  for (const needle of ['id="loginForm"', 'id="loginEmail"', 'id="loginPassword"']) {
    assert.ok(app.text.includes(needle), 'manual login selector preserved: ' + needle);
  }
  const keys = [...app.text.matchAll(/data-quick-login="([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(keys, Object.keys(DEMO).sort(), 'one quick sign-in per pre-created judge account');
  assert.ok(app.text.includes('<button type="button" class="secondary" data-quick-login="admin"'), 'quick buttons are type=button (never submit the manual form)');

  const js = (await call(env, 'GET', '/assets/app.js')).text;
  assert.ok(js.includes('DEMO_QUICK'), 'client quick-login credential map present');
  assert.ok(js.includes('api("/api/auth/login",{method:"POST",body:{email:cred.email,password:cred.password}})'), 'quick sign-in uses the real login endpoint');
  assert.ok(js.includes('signedInAs'), 'quick sign-in shows an adequate signed-in status');
  assert.ok(js.includes('api("/api/auth/login",{method:"POST",body:{email:val("loginEmail"),password:val("loginPassword")}})'), 'manual login handler unchanged');

  // Every offered quick account really logs in through that endpoint.
  const expectedRole = { admin: 'admin', moderator: 'moderator', provider: 'provider', provider2: 'provider', requester: 'requester', requester2: 'requester' };
  for (const key of keys) {
    const s = await login(env, DEMO[key].email, DEMO[key].password);
    assert.equal(s.user.role, expectedRole[key], 'quick account logs in: ' + key);
  }
});

test('organization types: polytechnic/business work on a fresh database (API + schema CHECK)', async () => {
  assert.ok(schemaSql.includes("'polytechnic'") && schemaSql.includes("'business'"), 'fresh schema CHECK includes new types');
  const env = createTestEnv();
  const req = await login(env, DEMO.requester.email, DEMO.requester.password);

  const poly = await call(env, 'POST', '/api/organizations', {
    token: req.token,
    body: { name: 'Regression Polytechnic, Dhaka', org_type: 'polytechnic', district: 'Dhaka', description: 'Lab sharing', shared_objectives: 'polytechnic laboratory training', budget_bdt_poisha: 1000000 },
  });
  assert.equal(poly.status, 201, poly.text);
  assert.equal(poly.data.organization.org_type, 'polytechnic');

  const biz = await call(env, 'POST', '/api/organizations', {
    token: req.token,
    body: { name: 'Regression Business Forum, Dhaka', org_type: 'business', district: 'Dhaka', description: 'Skills training', shared_objectives: 'business training presentation', budget_bdt_poisha: 500000 },
  });
  assert.equal(biz.status, 201, biz.text);
  assert.equal(biz.data.organization.org_type, 'business');

  const patched = await call(env, 'PATCH', '/api/organizations/' + poly.data.organization.id, { token: req.token, body: { org_type: 'business' } });
  assert.equal(patched.status, 200, patched.text);
  assert.equal(patched.data.organization.org_type, 'business');

  const bogus = await call(env, 'POST', '/api/organizations', {
    token: req.token,
    body: { name: 'Bogus Type Org', org_type: 'bogus', district: 'Dhaka' },
  });
  assert.equal(bogus.status, 400);

  const listBiz = await call(env, 'GET', '/api/organizations?type=business');
  assert.ok(listBiz.data.organizations.some((o) => o.id === biz.data.organization.id));
  assert.ok(listBiz.data.organizations.some((o) => o.id === poly.data.organization.id), 'patched-to-business org listed under business');
  const listPoly = await call(env, 'GET', '/api/organizations?type=polytechnic');
  assert.ok(!listPoly.data.organizations.some((o) => o.id === poly.data.organization.id), 'no longer listed under previous type');
});

test('migration 0001: upgrades an old-schema database non-destructively and is re-runnable', () => {
  // Reconstruct the previous schema by removing only the two new CHECK values.
  const oldSchema = schemaSql.replace("'polytechnic',", '').replace("'business',", '');
  assert.ok(!oldSchema.includes('polytechnic') && !oldSchema.includes('business'), 'reconstructed old schema has neither new type');

  const db = new DatabaseSync(':memory:');
  try {
    db.exec(oldSchema);
    db.prepare("INSERT INTO users (id, email, name, password_salt, password_hash, role) VALUES (1, 'old@resourcebridge.demo', 'Old Owner', 's', 'h', 'requester')").run();
    db.prepare("INSERT INTO organizations (id, owner_id, name, org_type, district, description, shared_objectives, budget_poisha) VALUES (7, 1, 'Pre-existing University', 'university', 'Dhaka', 'Kept verbatim', 'university laboratory', 123456)").run();

    // New types are rejected BEFORE migration (proves this is an upgrade path).
    assert.throws(
      () => db.prepare("INSERT INTO organizations (owner_id, name, org_type) VALUES (1, 'Too Early Polytechnic', 'polytechnic')").run(),
      'old CHECK must reject polytechnic before migration',
    );

    db.exec(migrationSql);
    let rows = db.prepare('SELECT id, name, org_type, budget_poisha FROM organizations ORDER BY id').all();
    assert.deepEqual(rows.map((r) => [r.id, r.name, r.org_type, r.budget_poisha]), [[7, 'Pre-existing University', 'university', 123456]], 'existing row preserved verbatim by migration');

    db.prepare("INSERT INTO organizations (owner_id, name, org_type, district) VALUES (1, 'New Polytechnic', 'polytechnic', 'Rajshahi')").run();
    db.prepare("INSERT INTO organizations (owner_id, name, org_type, district) VALUES (1, 'New Business', 'business', 'Dhaka')").run();

    // Re-running the completed migration must keep all rows (safe/idempotent).
    db.exec(migrationSql);
    rows = db.prepare('SELECT name, org_type FROM organizations ORDER BY id').all();
    assert.deepEqual(rows.map((r) => r.org_type), ['university', 'polytechnic', 'business'], 're-run preserves old and new rows');

    assert.throws(
      () => db.prepare("INSERT INTO organizations (owner_id, name, org_type) VALUES (1, 'Bogus', 'bogus')").run(),
      'widened CHECK still rejects unknown types',
    );

    const idx = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_organizations%' ORDER BY name").all().map((r) => r.name);
    assert.deepEqual(idx, ['idx_organizations_district', 'idx_organizations_owner'], 'indexes recreated after rebuild');
    const tableSql = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'organizations'").get().sql;
    assert.ok(tableSql.includes("'polytechnic'") && tableSql.includes("'business'"), 'migrated table sql contains new types');
  } finally {
    db.close();
  }
});

test('seed supplement: synthetic labs/equipment/training + institutional profiles, idempotent, no live-row collision', async () => {
  const env = createTestEnv();
  const db = env._db;
  const count = (sql) => db.prepare(sql).get().c;

  assert.equal(count('SELECT COUNT(*) AS c FROM resources'), 9, 'seeded resource count before supplement');
  assert.equal(count('SELECT COUNT(*) AS c FROM organizations'), 3, 'seeded organization count before supplement');
  assert.equal(count('SELECT COUNT(*) AS c FROM users'), 6, 'seeded user count before supplement');

  db.exec(supplementSql);
  db.exec(supplementSql); // second run must add nothing

  assert.equal(count('SELECT COUNT(*) AS c FROM resources'), 13, 'supplement adds exactly 4 listings once');
  assert.equal(count('SELECT COUNT(*) AS c FROM organizations'), 6, 'supplement adds exactly 3 profiles once');
  assert.equal(count('SELECT COUNT(*) AS c FROM users'), 6, 'supplement creates no new accounts');

  const suppResources = db.prepare("SELECT title, category, description FROM resources WHERE title LIKE 'Synthetic demo:%' ORDER BY title").all();
  assert.equal(suppResources.length, 4);
  assert.ok(suppResources.some((r) => /University.*lab/i.test(r.title)), 'university lab listing present');
  assert.ok(suppResources.some((r) => /Polytechnic workshop/i.test(r.title)), 'polytechnic workshop equipment present');
  assert.ok(suppResources.some((r) => /NGO.*training/i.test(r.title)), 'NGO training listing present');
  assert.ok(suppResources.some((r) => /Business presentation/i.test(r.title)), 'business equipment/training listing present');
  assert.ok(suppResources.every((r) => r.description.startsWith('Synthetic demo')), 'every supplement listing is labelled synthetic in its description');
  assert.ok(!/endorsed by|trusted by|testimonial from/i.test(supplementSql), 'no fake endorsement/testimonial claims in supplement data');

  const suppOrgs = db.prepare("SELECT name, org_type, description FROM organizations WHERE name LIKE 'Synthetic Demo %' ORDER BY org_type").all();
  assert.deepEqual(suppOrgs.map((o) => o.org_type), ['business', 'polytechnic', 'university'], 'profiles span business, polytechnic, university types');
  assert.ok(suppOrgs.every((o) => o.description.startsWith('Synthetic demo')), 'every supplement profile is labelled synthetic');

  // Live/seeded rows are untouched and supplement listings are public directory rows.
  const pub = await call(env, 'GET', '/api/resources?q=Synthetic%20demo&limit=100');
  assert.equal(pub.status, 200);
  assert.equal(pub.data.resources.length, 4, 'all supplement listings are active/public');
  const seeded = await call(env, 'GET', '/api/resources/2');
  assert.match(seeded.data.resource.title, /projector/i, 'seeded resource 2 untouched');
  for (const type of ['polytechnic', 'business', 'university']) {
    const list = await call(env, 'GET', '/api/organizations?type=' + type);
    assert.ok(list.data.organizations.some((o) => o.name.startsWith('Synthetic Demo')), type + ' supplement profile publicly listed');
  }
});
