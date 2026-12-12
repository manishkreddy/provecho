import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { Client, Pool } from 'pg';

/**
 * Spins up a throwaway Postgres database for integration tests.
 *
 * Set TEST_DATABASE_URL to a Postgres server with PostGIS available
 * (e.g. postgres://postgres:postgres@localhost:5432/postgres). Each test
 * file gets its own freshly migrated database, which is dropped afterwards.
 */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const MIGRATIONS_DIR = join(__dirname, '..', '..', '..', 'database', 'migrations');

// Supabase provides the `auth` and `storage` schemas and the anon/authenticated
// roles; the migrations reference them (RLS policies in 002, grants and the
// photo bucket in 004 onwards). Minimal stand-ins so plain PostGIS can run them.
const SUPABASE_AUTH_STUB = `
  DO $$ BEGIN
    BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; END;
    BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; END;
  END $$;
  CREATE SCHEMA IF NOT EXISTS auth;
  CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS 'SELECT NULL::uuid';
  CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY, email text);
  CREATE TABLE IF NOT EXISTS auth.mfa_factors (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, factor_type text, status text
  );
  CREATE SCHEMA IF NOT EXISTS storage;
  CREATE TABLE IF NOT EXISTS storage.buckets (
    id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
  );
  CREATE TABLE IF NOT EXISTS storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text);
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  CREATE OR REPLACE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE
    AS $f$ SELECT (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $f$;
`;

function withDatabase(url: string, database: string): string {
  const u = new URL(url);
  u.pathname = `/${database}`;
  return u.toString();
}

export interface TestDatabase {
  url: string;
  pool: Pool;
  drop: () => Promise<void>;
}

export async function createTestDatabase(): Promise<TestDatabase> {
  if (!TEST_DATABASE_URL) throw new Error('TEST_DATABASE_URL is not set');

  const name = `provecho_test_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const admin = new Client({ connectionString: TEST_DATABASE_URL });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.end();

  const url = withDatabase(TEST_DATABASE_URL, name);
  const setup = new Client({ connectionString: url });
  await setup.connect();
  await setup.query(SUPABASE_AUTH_STUB);
  const migrations = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of migrations) {
    await setup.query(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
  }
  await setup.end();

  const pool = new Pool({ connectionString: url, max: 5 });

  return {
    url,
    pool,
    drop: async () => {
      await pool.end();
      const c = new Client({ connectionString: TEST_DATABASE_URL });
      await c.connect();
      await c.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await c.end();
    },
  };
}

const BENGALURU = 'ST_SetSRID(ST_MakePoint(77.6408, 12.9784), 4326)::geography';

export async function insertUser(pool: Pool, role: 'donor' | 'receiver' | 'volunteer' | 'admin'): Promise<string> {
  const id = randomUUID();
  await pool.query(
    `INSERT INTO users (id, auth_user_id, email, full_name, role)
     VALUES ($1, $2, $3, $4, $5::user_role)`,
    [id, randomUUID(), `${id}@test.example`, `Test ${role}`, role],
  );
  return id;
}

export async function insertOrganization(
  pool: Pool,
  ownerUserId: string,
  verification: 'verified' | 'pending' = 'verified',
): Promise<string> {
  const { rows } = await pool.query(
    `INSERT INTO organizations (owner_user_id, name, type, city, approximate_area, exact_address, location, verification_status)
     VALUES ($1, 'Test Org', 'shelter', 'Bengaluru', 'Indiranagar', '1 Test Road', ${BENGALURU}, $2::verification_status)
     RETURNING id`,
    [ownerUserId, verification],
  );
  return rows[0].id;
}

export async function insertReceiver(
  pool: Pool,
  verification: 'verified' | 'pending' = 'verified',
): Promise<{ userId: string; orgId: string }> {
  const userId = await insertUser(pool, 'receiver');
  const orgId = await insertOrganization(pool, userId, verification);
  return { userId, orgId };
}

export async function insertListing(
  pool: Pool,
  donorUserId: string,
  opts: { quantity?: number; safeUntilSql?: string } = {},
): Promise<string> {
  const quantity = opts.quantity ?? 50;
  const safeUntil = opts.safeUntilSql ?? `NOW() + INTERVAL '4 hours'`;
  const { rows: cat } = await pool.query(
    `INSERT INTO food_categories (slug, name_en, name_kn, name_hi)
     VALUES ('test-meals', 'Meals', 'Meals', 'Meals')
     ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug
     RETURNING id`,
  );
  const { rows } = await pool.query(
    `INSERT INTO food_listings (
       donor_user_id, category_id, title, total_quantity, available_quantity,
       prepared_at, safe_until, city, approximate_area, exact_pickup_address, location, status
     ) VALUES (
       $1, $2, 'Test meals', $3, $3,
       NOW() - INTERVAL '5 hours', ${safeUntil}, 'Bengaluru', 'Indiranagar', '1 Test Road', ${BENGALURU}, 'active'
     ) RETURNING id`,
    [donorUserId, cat[0].id, quantity],
  );
  return rows[0].id;
}

export interface ListingQuantities {
  total: number;
  available: number;
  reserved: number;
  status: string;
  activeReservations: number;
  liveClaimQuantity: number;
}

export async function getListingQuantities(pool: Pool, listingId: string): Promise<ListingQuantities> {
  const { rows } = await pool.query(
    `SELECT
       fl.total_quantity::float AS total,
       fl.available_quantity::float AS available,
       fl.reserved_quantity::float AS reserved,
       fl.status::text AS status,
       (SELECT COALESCE(SUM(r.reserved_quantity), 0)::float FROM inventory_reservations r
         WHERE r.listing_id = fl.id AND r.status IN ('active', 'confirmed')) AS "activeReservations",
       (SELECT COALESCE(SUM(c.requested_quantity), 0)::float FROM claims c
         WHERE c.listing_id = fl.id AND c.status IN ('pending', 'accepted')) AS "liveClaimQuantity"
     FROM food_listings fl WHERE fl.id = $1`,
    [listingId],
  );
  return rows[0];
}

/**
 * Holds a FOR UPDATE lock on a listing so that concurrent claims all queue up
 * behind it. Call release() once waitForBlocked() reports they are waiting;
 * this makes the race deterministic instead of relying on timing.
 */
export async function lockListing(pool: Pool, listingId: string) {
  const client = await pool.connect();
  await client.query('BEGIN');
  await client.query('SELECT 1 FROM food_listings WHERE id = $1 FOR UPDATE', [listingId]);
  const { rows } = await client.query('SELECT pg_backend_pid() AS pid');
  const pid: number = rows[0].pid;

  return {
    async waitForBlocked(count: number, timeoutMs = 15_000) {
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        const { rows: r } = await pool.query(
          // Later waiters queue behind the first one's tuple lock, so count every
          // session in this database waiting on a lock rather than direct blockees.
          `SELECT COUNT(*)::int AS n FROM pg_stat_activity
           WHERE datname = current_database() AND wait_event_type = 'Lock' AND pid <> $1`,
          [pid],
        );
        if (r[0].n >= count) return;
        if (Date.now() > deadline) throw new Error(`Only ${r[0].n} of ${count} sessions blocked on listing lock`);
        await new Promise((res) => setTimeout(res, 25));
      }
    },
    async release() {
      await client.query('COMMIT');
      client.release();
    },
  };
}
