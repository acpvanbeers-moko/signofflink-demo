import pg from "pg";
import {
  addWaitlistSignup as addSqliteWaitlistSignup,
  waitlistCount as sqliteWaitlistCount,
} from "./db.js";

const { Pool } = pg;

let pool = null;
let storage = "sqlite";

export function waitlistStorage() {
  return storage;
}

export function postgresSslConfig(databaseUrl) {
  let parsed;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    return undefined;
  }
  const host = parsed.hostname.toLowerCase();
  const sslmode = (parsed.searchParams.get("sslmode") || "").toLowerCase();
  if (host.endsWith(".render.com") || sslmode === "require") {
    return { rejectUnauthorized: false };
  }
  return undefined;
}

export async function initWaitlistStore() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    storage = "sqlite";
    pool = null;
    return storage;
  }

  pool = new Pool({
    connectionString: databaseUrl,
    ssl: postgresSslConfig(databaseUrl),
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS waitlist (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      agency_type TEXT,
      would_pay INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )
  `);

  storage = "postgres";
  return storage;
}

export async function waitlistCount() {
  if (!pool) return sqliteWaitlistCount();
  const result = await pool.query("SELECT COUNT(*)::int AS count FROM waitlist");
  return result.rows[0].count;
}

export async function addWaitlistSignup({ email, agencyType, wouldPay }) {
  if (!pool) return addSqliteWaitlistSignup({ email, agencyType, wouldPay });

  const result = await pool.query(
    `INSERT INTO waitlist (email, agency_type, would_pay, created_at)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [email, agencyType || null, wouldPay ? 1 : 0, new Date().toISOString()]
  );
  return { created: result.rowCount > 0 };
}

export async function closeWaitlistStore() {
  if (!pool) return;
  await pool.end();
  pool = null;
  storage = "sqlite";
}
