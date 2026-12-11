import pg from 'pg';

export type Result = { rows: Record<string, unknown>[]; rowCount: number; error: string | null };

export const url = () => process.env.RLS_TEST_DB_URL!;

let pool: pg.Pool | undefined;
export function getPool() {
  pool ??= new pg.Pool({ connectionString: url(), max: 4 });
  return pool;
}
export const closePool = () => pool?.end();

/** Consulta como superusuario (preparar datos; ignora RLS). */
export async function sudo<T extends Record<string, unknown> = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
) {
  return (await getPool().query(sql, params)).rows as T[];
}

export type Actor = { label: string; userId: string | null; role?: 'service_role' };

export type Session = {
  /** Corre una sentencia; si falla, devuelve el código SQLSTATE en `error` sin romper la transacción. */
  run(sql: string, params?: unknown[]): Promise<Result>;
};

/** Ejecuta `fn` con la identidad de `actor` (rol authenticated o anon) y revierte todo al final. */
export async function as<T>(actor: Actor, fn: (s: Session) => Promise<T>): Promise<T> {
  const c = await getPool().connect();
  try {
    await c.query('begin');
    await c.query(`set local role ${actor.role ?? (actor.userId ? 'authenticated' : 'anon')}`);
    if (actor.userId) {
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [
        JSON.stringify({ sub: actor.userId, role: 'authenticated' }),
      ]);
    }
    let n = 0;
    return await fn({
      async run(sql, params = []) {
        const sp = `sp${n++}`;
        await c.query(`savepoint ${sp}`);
        try {
          const r = await c.query(sql, params);
          await c.query(`release savepoint ${sp}`);
          return { rows: r.rows, rowCount: r.rowCount ?? 0, error: null };
        } catch (e) {
          await c.query(`rollback to savepoint ${sp}`);
          const code = (e as { code?: string }).code ?? 'unknown';
          const msg = (e as Error).message;
          return { rows: [], rowCount: 0, error: `${code}:${msg}` };
        }
      },
    });
  } finally {
    await c.query('rollback');
    c.release();
  }
}
