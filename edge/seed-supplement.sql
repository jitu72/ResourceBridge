-- ResourceBridge Edge — OPTIONAL synthetic institutional seed supplement
-- Apply AFTER schema.sql + seed.sql (for an existing database created from
-- the older schema, first apply migrations/0001_add_polytechnic_business_org_types.sql
-- so the 'polytechnic' and 'business' organization types are accepted):
--
--   Fresh database:   schema.sql -> seed.sql -> seed-supplement.sql
--   Existing database: migrations/0001...sql -> seed-supplement.sql
--
--   From the repository root:
--     npx wrangler d1 execute resourcebridge-edge-db --file=edge/seed-supplement.sql
--   From inside edge/:
--     npx wrangler d1 execute resourcebridge-edge-db --file=seed-supplement.sql
--   Local development: add --local to the command above.
--
-- OPTIONAL and IDEMPOTENT: every INSERT below is guarded by NOT EXISTS on the
-- exact title/name, and no fixed row ids are used (AUTOINCREMENT assigns fresh
-- ids), so this file cannot collide with live rows (seeded ids 1-9 / 1-6 or
-- judge-created rows) and re-running it adds no duplicates.
--
-- ALL DATA IS SYNTHETIC DEMO DATA. Titles/names are prefixed "Synthetic demo"
-- and describe generic fictional offerings. No real university, polytechnic,
-- NGO, business or any other institution is named, represented or endorsed,
-- and there are no testimonials or partnership claims. Listings are owned by
-- the pre-seeded demo provider accounts and profiles by the pre-seeded demo
-- requester accounts (looked up by email), so no new accounts are created.
-- Money is BDT poisha (100 poisha = BDT 1); market rates are invented demo
-- benchmarks used only for the labelled estimated-savings figure.

-- Labs + equipment: university electronics/physics lab trainer kits (Dhaka)
INSERT INTO resources (provider_id, title, category, description, location, tags, quantity, price_per_day_poisha, market_rate_per_day_poisha, available_from, available_to, status)
SELECT u.id,
  'Synthetic demo: University electronics and physics lab trainer kits',
  'equipment',
  'Synthetic demo listing, not a real university: bench trainer boards, multimeters and physics lab kits for supervised undergraduate practical sessions in Dhaka. Invented demo data from a demo provider account.',
  'Dhaka',
  'university,laboratory,electronics,physics,training,equipment',
  6, 0, 90000, '2026-01-01T00:00:00.000Z', '2027-12-31T00:00:00.000Z', 'active'
FROM users u
WHERE u.email = 'provider@resourcebridge.demo'
  AND NOT EXISTS (SELECT 1 FROM resources r WHERE r.title = 'Synthetic demo: University electronics and physics lab trainer kits');

-- Equipment: polytechnic workshop measurement and drill set (Rajshahi)
INSERT INTO resources (provider_id, title, category, description, location, tags, quantity, price_per_day_poisha, market_rate_per_day_poisha, available_from, available_to, status)
SELECT u.id,
  'Synthetic demo: Polytechnic workshop measurement and drill set',
  'equipment',
  'Synthetic demo listing, not a real polytechnic: workshop measurement instruments and a bench drill set for supervised polytechnic practical classes in Rajshahi. Invented demo data from a demo provider account.',
  'Rajshahi',
  'polytechnic,workshop,measurement,drill,training,equipment',
  8, 40000, 70000, '2026-01-01T00:00:00.000Z', '2027-12-31T00:00:00.000Z', 'active'
FROM users u
WHERE u.email = 'provider2@resourcebridge.demo'
  AND NOT EXISTS (SELECT 1 FROM resources r WHERE r.title = 'Synthetic demo: Polytechnic workshop measurement and drill set');

-- Training: NGO/community digital-skills training sessions (Sylhet)
INSERT INTO resources (provider_id, title, category, description, location, tags, quantity, price_per_day_poisha, market_rate_per_day_poisha, available_from, available_to, status)
SELECT u.id,
  'Synthetic demo: NGO digital-skills training sessions for community groups',
  'mentorship',
  'Synthetic demo training, not a real NGO: two-hour introductory digital-skills sessions covering documents, spreadsheets and safe browsing for community groups in Sylhet. Invented demo data from a demo provider account.',
  'Sylhet',
  'ngo,training,digital-skills,workshop,mentor',
  3, 0, 150000, '2026-01-01T00:00:00.000Z', '2027-12-31T00:00:00.000Z', 'active'
FROM users u
WHERE u.email = 'provider2@resourcebridge.demo'
  AND NOT EXISTS (SELECT 1 FROM resources r WHERE r.title = 'Synthetic demo: NGO digital-skills training sessions for community groups');

-- Equipment + training: business presentation and interview practice kit (Dhaka)
INSERT INTO resources (provider_id, title, category, description, location, tags, quantity, price_per_day_poisha, market_rate_per_day_poisha, available_from, available_to, status)
SELECT u.id,
  'Synthetic demo: Business presentation and interview practice kit',
  'equipment',
  'Synthetic demo listing, not a real business: projector, tripod and audio recorder for presentation and interview practice workshops in Dhaka. Invented demo data from a demo provider account.',
  'Dhaka',
  'business,presentation,interview,training,equipment',
  2, 25000, 45000, '2026-01-01T00:00:00.000Z', '2027-12-31T00:00:00.000Z', 'active'
FROM users u
WHERE u.email = 'provider@resourcebridge.demo'
  AND NOT EXISTS (SELECT 1 FROM resources r WHERE r.title = 'Synthetic demo: Business presentation and interview practice kit');

-- Organization profiles (synthetic; new polytechnic/business/university types)
INSERT INTO organizations (owner_id, name, org_type, district, description, shared_objectives, budget_poisha)
SELECT u.id,
  'Synthetic Demo Polytechnic Institute, Chattogram',
  'polytechnic',
  'Chattogram',
  'Synthetic demo profile, not a real institution: invented polytechnic profile used to show laboratory, workshop and training sharing in Chattogram.',
  'polytechnic laboratory workshop equipment training students',
  8000000
FROM users u
WHERE u.email = 'requester@resourcebridge.demo'
  AND NOT EXISTS (SELECT 1 FROM organizations o WHERE o.name = 'Synthetic Demo Polytechnic Institute, Chattogram');

INSERT INTO organizations (owner_id, name, org_type, district, description, shared_objectives, budget_poisha)
SELECT u.id,
  'Synthetic Demo Business Skills Forum, Dhaka',
  'business',
  'Dhaka',
  'Synthetic demo profile, not a real business: invented business-skills profile for presentation, interview and workplace training in Dhaka.',
  'business training presentation workshop interview skills equipment',
  4000000
FROM users u
WHERE u.email = 'requester2@resourcebridge.demo'
  AND NOT EXISTS (SELECT 1 FROM organizations o WHERE o.name = 'Synthetic Demo Business Skills Forum, Dhaka');

INSERT INTO organizations (owner_id, name, org_type, district, description, shared_objectives, budget_poisha)
SELECT u.id,
  'Synthetic Demo University Science Society, Dhaka',
  'university',
  'Dhaka',
  'Synthetic demo profile, not a real university: invented university science society profile for laboratory and training sharing in Dhaka.',
  'university laboratory science physics electronics training students',
  6000000
FROM users u
WHERE u.email = 'requester@resourcebridge.demo'
  AND NOT EXISTS (SELECT 1 FROM organizations o WHERE o.name = 'Synthetic Demo University Science Society, Dhaka');
