import pg from 'pg';

// Las respuestas conservan la forma que tenían con Supabase: fechas como texto y números como número.
pg.types.setTypeParser(1082, (v) => v); // date: 'YYYY-MM-DD'
pg.types.setTypeParser(1184, (v) => new Date(v).toISOString()); // timestamptz
pg.types.setTypeParser(20, (v) => Number(v)); // bigint
pg.types.setTypeParser(1700, (v) => Number(v)); // numeric

let pool: pg.Pool | undefined;

/** Pool único del proceso. Railway entrega DATABASE_URL; DATABASE_SSL=true si la conexión lo exige. */
export function getPool(): pg.Pool {
  if (!pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('Falta DATABASE_URL. Revisa .env.example.');
    pool = new pg.Pool({
      connectionString: url,
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pool;
}
