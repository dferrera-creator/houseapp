import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';

export const ADMIN_URL =
  process.env.RLS_ADMIN_URL ?? 'postgres://postgres:postgres@127.0.0.1:5432/postgres';
export const TEST_DB = 'houseapp_rls';

export function testDbUrl(): string {
  const u = new URL(ADMIN_URL);
  u.pathname = `/${TEST_DB}`;
  return u.toString();
}

/** Crea una base limpia, aplica el shim de Supabase y todas las migraciones en orden. */
export default async function setup() {
  const root = new pg.Client({ connectionString: ADMIN_URL });
  await root.connect();
  await root.query(`drop database if exists ${TEST_DB} with (force)`);
  await root.query(`create database ${TEST_DB}`);
  await root.end();

  const db = new pg.Client({ connectionString: testDbUrl() });
  await db.connect();
  await db.query(readFileSync('tests/rls/supabase-shim.sql', 'utf8'));
  const dir = 'supabase/migrations';
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    await db.query(readFileSync(join(dir, f), 'utf8'));
  }
  await db.end();
  process.env.RLS_TEST_DB_URL = testDbUrl();
}
