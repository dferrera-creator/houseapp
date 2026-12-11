// Aplica las migraciones de supabase/migrations a un Postgres común (por ejemplo, el de Railway).
// Primero deja listo lo mínimo que las migraciones esperan de Supabase (roles, auth.users, auth.uid())
// con tests/rls/supabase-shim.sql, que es idempotente. Cada migración corre una sola vez, en su
// propia transacción, y queda registrada en public.schema_migrations.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Falta DATABASE_URL. Ejemplo: postgres://usuario:clave@host:5432/railway');
  process.exit(1);
}

const client = new pg.Client({ connectionString: url, ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined });
await client.connect();
try {
  await client.query('select pg_advisory_lock(727274)'); // evita dos despliegues migrando a la vez
  await client.query(readFileSync(join(root, 'tests/rls/supabase-shim.sql'), 'utf8'));
  await client.query('create table if not exists public.schema_migrations (version text primary key, applied_at timestamptz not null default now())');
  const done = new Set((await client.query('select version from public.schema_migrations')).rows.map((r) => r.version));
  const files = readdirSync(join(root, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort();
  let applied = 0;
  for (const f of files) {
    if (done.has(f)) continue;
    await client.query('begin');
    try {
      await client.query(readFileSync(join(root, 'supabase/migrations', f), 'utf8'));
      await client.query('insert into public.schema_migrations (version) values ($1)', [f]);
      await client.query('commit');
    } catch (e) {
      await client.query('rollback');
      console.error(`Falló ${f}: ${e.message}`);
      process.exit(1);
    }
    console.log(`aplicada ${f}`);
    applied++;
  }
  console.log(applied === 0 ? 'Base al día.' : `Listo: ${applied} migración(es) aplicada(s).`);
} finally {
  await client.end();
}
