-- ResourceBridge migration 0001: allow 'polytechnic' and 'business' organization types
-- =====================================================================================
-- PURPOSE
--   Widen the organizations.org_type CHECK constraint to also accept
--   'polytechnic' and 'business'. SQLite/D1 cannot alter a CHECK constraint in
--   place, so this file rebuilds the (small, unreferenced-by-other-tables)
--   organizations table: create new table -> copy every row -> drop old table
--   -> rename -> recreate indexes. NO rows are deleted by hand; every existing
--   organization (ids, owners, budgets, timestamps) is copied verbatim.
--   The new CHECK still rejects unknown types (e.g. 'bogus' stays invalid).
--   Re-running this file after a successful run is safe: it rebuilds the same
--   widened table again and copies the same rows.
--
-- WHEN TO RUN
--   EXISTING databases only (created from the previous schema.sql). Fresh
--   databases created from the current schema.sql already include these types
--   and do NOT need this migration.
--   Do NOT try to upgrade by re-running schema.sql: it uses
--   CREATE TABLE IF NOT EXISTS, which never alters the existing CHECK.
--
-- EXACT INSTRUCTIONS (apply migration BEFORE deploying the updated Worker;
-- the old Worker keeps working either way, it just cannot create the two
-- new types until both the migration and the deployment are done):
--
--   1. (Recommended) Take a backup/export of the database first, e.g.:
--        npx wrangler d1 export resourcebridge-edge-db --output=backup-before-0001.sql
--
--   2. Apply this migration to the remote database.
--      From the repository root:
--        npx wrangler d1 execute resourcebridge-edge-db --file=edge/migrations/0001_add_polytechnic_business_org_types.sql
--      From inside the edge/ directory instead:
--        npx wrangler d1 execute resourcebridge-edge-db --file=migrations/0001_add_polytechnic_business_org_types.sql
--      For local development add --local, e.g.:
--        npx wrangler d1 execute resourcebridge-edge-db --local --file=edge/migrations/0001_add_polytechnic_business_org_types.sql
--
--   3. Verify the widened constraint and that data survived:
--        npx wrangler d1 execute resourcebridge-edge-db --command="SELECT sql FROM sqlite_master WHERE type='table' AND name='organizations';"
--        npx wrangler d1 execute resourcebridge-edge-db --command="SELECT org_type, COUNT(*) AS n FROM organizations GROUP BY org_type ORDER BY org_type;"
--      The sql output must contain 'polytechnic' and 'business', and the
--      counts must match your pre-migration counts.
--
--   4. Deploy the Worker (from the repository root or edge/, as usual):
--        npx wrangler deploy
--
--   5. Smoke-check: open /api/health (expect db: true), sign in at /app and
--      create an organization with type Polytechnic or Business.
--
-- RECOVERY (only if the run was interrupted mid-file)
--   Check which tables exist:
--     SELECT name FROM sqlite_master WHERE type='table' AND name IN ('organizations','organizations_new');
--   - If only 'organizations' exists, simply re-run this file.
--   - If only 'organizations_new' exists (interrupted after DROP), finish with:
--       ALTER TABLE organizations_new RENAME TO organizations;
--     then recreate the two indexes at the bottom of this file.
-- =====================================================================================

CREATE TABLE organizations_new (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  org_type          TEXT NOT NULL DEFAULT 'other'
                    CHECK (org_type IN ('school','college','university','polytechnic','ngo','business','community_centre','youth_club','clinic','library','other')),
  district          TEXT NOT NULL DEFAULT '',
  description       TEXT NOT NULL DEFAULT '',
  shared_objectives TEXT NOT NULL DEFAULT '',
  budget_poisha     INTEGER NOT NULL DEFAULT 0 CHECK (budget_poisha >= 0),
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO organizations_new (id, owner_id, name, org_type, district, description, shared_objectives, budget_poisha, created_at, updated_at)
SELECT id, owner_id, name, org_type, district, description, shared_objectives, budget_poisha, created_at, updated_at
FROM organizations;

DROP TABLE organizations;

ALTER TABLE organizations_new RENAME TO organizations;

CREATE INDEX IF NOT EXISTS idx_organizations_owner ON organizations(owner_id);
CREATE INDEX IF NOT EXISTS idx_organizations_district ON organizations(district);
