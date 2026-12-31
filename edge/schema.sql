-- ResourceBridge Edge — D1 schema (SQLite-compatible)
-- Original schema for this project. Apply with:
--   wrangler d1 execute <db> --file=schema.sql
-- Tests apply this exact file to Node 22 built-in sqlite (:memory:).

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin','moderator','provider','requester')),
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  locale        TEXT NOT NULL DEFAULT 'en' CHECK (locale IN ('en','bn')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  revoked    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- Login failure tracking for a minimal server-side lockout (no KV needed).
CREATE TABLE IF NOT EXISTS auth_attempts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  email        TEXT NOT NULL COLLATE NOCASE,
  success      INTEGER NOT NULL DEFAULT 0,
  attempted_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_auth_attempts_email ON auth_attempts(email, attempted_at);

CREATE TABLE IF NOT EXISTS resources (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title             TEXT NOT NULL,
  category          TEXT NOT NULL DEFAULT 'general',
  description       TEXT NOT NULL DEFAULT '',
  location          TEXT NOT NULL DEFAULT '',
  tags              TEXT NOT NULL DEFAULT '',
  quantity          INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  -- Money is Bangladesh taka in poisha (100 poisha = BDT 1), Bangladesh currency only.
  price_per_day_poisha INTEGER NOT NULL DEFAULT 0 CHECK (price_per_day_poisha >= 0),
  -- Provider-declared typical market rate/day in poisha; used ONLY for the
  -- clearly-labelled estimated-savings figure, never for billing.
  market_rate_per_day_poisha INTEGER NOT NULL DEFAULT 0 CHECK (market_rate_per_day_poisha >= 0),
  available_from    TEXT,
  available_to      TEXT,
  status            TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','active','paused','suspended')),
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_resources_status ON resources(status);
CREATE INDEX IF NOT EXISTS idx_resources_provider ON resources(provider_id);
CREATE INDEX IF NOT EXISTS idx_resources_category ON resources(category);
CREATE INDEX IF NOT EXISTS idx_resources_location ON resources(location);
CREATE TABLE IF NOT EXISTS resource_locations (resource_id INTEGER PRIMARY KEY REFERENCES resources(id) ON DELETE CASCADE, latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90), longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180));
CREATE TABLE IF NOT EXISTS organization_locations (organization_id INTEGER PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE, latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90), longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180));
CREATE TABLE IF NOT EXISTS resource_institutions (resource_id INTEGER PRIMARY KEY REFERENCES resources(id) ON DELETE CASCADE, organization_id INTEGER REFERENCES organizations(id) ON DELETE SET NULL);

CREATE TABLE IF NOT EXISTS bookings (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  resource_id  INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_at     TEXT NOT NULL,
  ends_at      TEXT NOT NULL,
  quantity     INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  purpose      TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending','approved','rejected','cancelled')),
  reviewed_by  INTEGER REFERENCES users(id),
  review_note  TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (ends_at > start_at)
);
CREATE INDEX IF NOT EXISTS idx_bookings_resource ON bookings(resource_id, status);
CREATE INDEX IF NOT EXISTS idx_bookings_requester ON bookings(requester_id);
CREATE INDEX IF NOT EXISTS idx_bookings_provider ON bookings(provider_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);

CREATE TABLE IF NOT EXISTS proposals (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id  INTEGER REFERENCES users(id) ON DELETE CASCADE,
  resource_id  INTEGER REFERENCES resources(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  message      TEXT NOT NULL DEFAULT '',
  needed_by    TEXT,
  budget_poisha INTEGER NOT NULL DEFAULT 0 CHECK (budget_poisha >= 0),
  status       TEXT NOT NULL DEFAULT 'open'
               CHECK (status IN ('open','accepted','rejected','withdrawn')),
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_proposals_requester ON proposals(requester_id);
CREATE INDEX IF NOT EXISTS idx_proposals_provider ON proposals(provider_id);
CREATE INDEX IF NOT EXISTS idx_proposals_status ON proposals(status);

-- Organization profiles (Bangladesh institutions/community groups).
-- One owning account administers the profile in this MVP; the profile carries
-- a district, shared objectives text and a planning budget (BDT poisha) that
-- the matcher can use. Multi-member org RBAC is NOT implemented (see docs).
CREATE TABLE IF NOT EXISTS organizations (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  org_type         TEXT NOT NULL DEFAULT 'other'
                   CHECK (org_type IN ('school','college','university','polytechnic','ngo','business','community_centre','youth_club','clinic','library','other')),
  district         TEXT NOT NULL DEFAULT '',
  description      TEXT NOT NULL DEFAULT '',
  shared_objectives TEXT NOT NULL DEFAULT '',
  budget_poisha    INTEGER NOT NULL DEFAULT 0 CHECK (budget_poisha >= 0),
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_organizations_owner ON organizations(owner_id);
CREATE INDEX IF NOT EXISTS idx_organizations_district ON organizations(district);
