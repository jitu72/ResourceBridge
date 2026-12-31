# ResourceBridge DB migrations

Apply migrations in filename order. Fresh databases created from the current
`edge/schema.sql` already include all changes in these files and do **not**
need them; migrations are for databases created from an earlier schema.

## 0001 — `polytechnic` and `business` organization types

Widens the `organizations.org_type` CHECK constraint (SQLite/D1 cannot alter a
CHECK in place, so the table is rebuilt and every row copied — non-destructive).

Exact steps for the live remote database (run the migration **before**
deploying the updated Worker):

```bash
# 0. Optional but recommended backup
npx wrangler d1 export resourcebridge-edge-db --output=backup-before-0001.sql

# 1. Apply (from the repository root)
npx wrangler d1 execute resourcebridge-edge-db --file=edge/migrations/0001_add_polytechnic_business_org_types.sql
#    From inside edge/ instead: --file=migrations/0001_add_polytechnic_business_org_types.sql
#    Local development: add --local to the execute command above.

# 2. Verify the new constraint and row counts
npx wrangler d1 execute resourcebridge-edge-db --command="SELECT sql FROM sqlite_master WHERE type='table' AND name='organizations';"
npx wrangler d1 execute resourcebridge-edge-db --command="SELECT org_type, COUNT(*) AS n FROM organizations GROUP BY org_type ORDER BY org_type;"

# 3. Deploy the Worker, then smoke-check /api/health and create a
#    Polytechnic/Business organization at /app.
npx wrangler deploy
```

Re-running a completed migration is safe (it rebuilds the same widened table
and copies the same rows). If a run is interrupted, see the recovery notes in
the header of the SQL file itself.
