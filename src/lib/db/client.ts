import type { Pool, PoolClient } from 'pg';

/**
 * Capa de datos con la misma forma que usaba `supabase-js` (from/select/eq/rpc...).
 *
 * Regla de seguridad: TODA consulta pasa por `runAs`, que abre una transacción, cambia al rol
 * (`anon`, `authenticated` o `service_role`) y fija las claims de la persona. Así las políticas
 * RLS siguen decidiendo quién ve qué. No hay ninguna ruta que consulte con el rol del pool.
 */

export type Role = 'anon' | 'authenticated' | 'service_role';
export type Identity = { role: Role; user?: { id: string; email: string | null } | null };
export type DbError = { code: string; message: string; details: string | null; hint: string | null; status: number };
export type DbResult<T> = { data: T; error: null } | { data: null; error: DbError };

const ROLES: readonly Role[] = ['anon', 'authenticated', 'service_role'];
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

function ident(name: string): string {
  if (!IDENT.test(name)) throw new Error(`Identificador no válido: ${name}`);
  return `"${name}"`;
}

export async function runAs<T>(pool: Pool, who: Identity, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  if (!ROLES.includes(who.role)) throw new Error('Rol no válido');
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query(`set local role ${who.role}`);
    if (who.role === 'authenticated') {
      if (!who.user) throw new Error('Una consulta como authenticated necesita persona');
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [
        JSON.stringify({ sub: who.user.id, role: 'authenticated', email: who.user.email }),
      ]);
    }
    const out = await fn(c);
    await c.query('commit');
    return out;
  } catch (e) {
    await c.query('rollback').catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}

function toError(e: unknown): DbError {
  const err = e as { code?: string; message?: string; detail?: string; hint?: string };
  const code = err.code ?? 'unknown';
  const status = code === '42501' ? 403 : code.startsWith('23') ? 409 : code === '28000' ? 401 : 400;
  return { code, message: err.message ?? 'Error de base de datos', details: err.detail ?? null, hint: err.hint ?? null, status };
}

const param = (v: unknown) =>
  v !== null && typeof v === 'object' && !(v instanceof Date) && !Buffer.isBuffer(v) ? JSON.stringify(v) : v;

/** Separa por comas ignorando las que están dentro de paréntesis. */
function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/**
 * Columnas del select. Soporta `*`, columnas simples y una relación a uno por convención:
 * `households(id, name)` se une por `<tabla en singular>_id` (p. ej. household_id → households.id).
 */
function selectList(table: string, cols: string): string {
  const parts = cols.trim() === '' ? ['*'] : splitTop(cols);
  return parts
    .map((p) => {
      if (p === '*') return '*';
      const m = /^([A-Za-z_][A-Za-z0-9_]*)\((.*)\)$/.exec(p);
      if (m) {
        const rel = m[1]!;
        const fk = `${rel.replace(/s$/, '')}_id`;
        const inner = splitTop(m[2]!).map(ident).join(', ');
        return `(select to_jsonb(r) from (select ${inner} from public.${ident(rel)} x where x.id = ${ident(table)}.${ident(fk)}) r) as ${ident(rel)}`;
      }
      return `${ident(table)}.${ident(p)}`;
    })
    .join(', ');
}

type Filter = { sql: (n: number) => string; values: unknown[] };
type Mode = 'select' | 'insert' | 'update' | 'delete';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

class Query<T = Row[]> implements PromiseLike<DbResult<T>> {
  private mode: Mode = 'select';
  private cols = '*';
  private returning = false;
  private filters: Filter[] = [];
  private orders: string[] = [];
  private max: number | null = null;
  private shape: 'many' | 'maybe' | 'one' = 'many';
  private rows: Record<string, unknown>[] = [];
  private patch: Record<string, unknown> = {};

  constructor(
    private run: <R>(fn: (c: PoolClient) => Promise<R>) => Promise<R>,
    private table: string,
  ) {
    ident(table);
  }

  select(cols = '*'): this {
    if (this.mode === 'select') this.cols = cols;
    else {
      this.returning = true;
      this.cols = cols;
    }
    return this;
  }
  insert(values: Record<string, unknown> | Record<string, unknown>[]): this {
    this.mode = 'insert';
    this.rows = Array.isArray(values) ? values : [values];
    return this;
  }
  update(values: Record<string, unknown>): this {
    this.mode = 'update';
    this.patch = values;
    return this;
  }
  delete(): this {
    this.mode = 'delete';
    return this;
  }

  private op(col: string, sqlOp: string, value: unknown): this {
    const c = `${ident(this.table)}.${ident(col)}`;
    this.filters.push({ sql: (n) => `${c} ${sqlOp} $${n}`, values: [param(value)] });
    return this;
  }
  eq(col: string, v: unknown) {
    return this.op(col, '=', v);
  }
  neq(col: string, v: unknown) {
    return this.op(col, '<>', v);
  }
  gt(col: string, v: unknown) {
    return this.op(col, '>', v);
  }
  gte(col: string, v: unknown) {
    return this.op(col, '>=', v);
  }
  lt(col: string, v: unknown) {
    return this.op(col, '<', v);
  }
  lte(col: string, v: unknown) {
    return this.op(col, '<=', v);
  }
  ilike(col: string, v: string) {
    return this.op(col, 'ilike', v);
  }
  is(col: string, v: null | boolean) {
    const c = `${ident(this.table)}.${ident(col)}`;
    const lit = v === null ? 'null' : v ? 'true' : 'false';
    this.filters.push({ sql: () => `${c} is ${lit}`, values: [] });
    return this;
  }
  in(col: string, vs: unknown[]) {
    const c = `${ident(this.table)}.${ident(col)}`;
    this.filters.push({ sql: (n) => `${c} = any($${n})`, values: [vs] });
    return this;
  }
  order(col: string, opts: { ascending?: boolean } = {}) {
    this.orders.push(`${ident(this.table)}.${ident(col)} ${opts.ascending === false ? 'desc' : 'asc'}`);
    return this;
  }
  limit(n: number) {
    this.max = Math.max(0, Math.floor(n));
    return this;
  }
  maybeSingle(): Query<Row | null> {
    this.shape = 'maybe';
    return this as unknown as Query<Row | null>;
  }
  single(): Query<Row> {
    this.shape = 'one';
    return this as unknown as Query<Row>;
  }

  private where(values: unknown[]): string {
    if (this.filters.length === 0) return '';
    const parts = this.filters.map((f) => {
      const sql = f.sql(values.length + 1);
      values.push(...f.values);
      return sql;
    });
    return ` where ${parts.join(' and ')}`;
  }

  private build(): { sql: string; values: unknown[] } {
    const t = `public.${ident(this.table)}`;
    const values: unknown[] = [];
    const ret = this.returning ? ` returning ${selectList(this.table, this.cols)}` : '';
    if (this.mode === 'select') {
      let sql = `select ${selectList(this.table, this.cols)} from ${t}${this.where(values)}`;
      if (this.orders.length) sql += ` order by ${this.orders.join(', ')}`;
      const cap = this.shape === 'maybe' || this.shape === 'one' ? 2 : null;
      const lim = this.max !== null && cap !== null ? Math.min(this.max, cap) : (this.max ?? cap);
      if (lim !== null) sql += ` limit ${lim}`;
      return { sql, values };
    }
    if (this.mode === 'insert') {
      const keys = [...new Set(this.rows.flatMap((r) => Object.keys(r)))];
      if (keys.length === 0) return { sql: `insert into ${t} default values${ret}`, values };
      const tuples = this.rows.map((r) => {
        const cells = keys.map((k) => {
          if (!(k in r) || r[k] === undefined) return 'default';
          values.push(param(r[k]));
          return `$${values.length}`;
        });
        return `(${cells.join(', ')})`;
      });
      return { sql: `insert into ${t} (${keys.map(ident).join(', ')}) values ${tuples.join(', ')}${ret}`, values };
    }
    if (this.mode === 'update') {
      const keys = Object.keys(this.patch).filter((k) => this.patch[k] !== undefined);
      const sets = keys.map((k) => {
        values.push(param(this.patch[k]));
        return `${ident(k)} = $${values.length}`;
      });
      return { sql: `update ${t} set ${sets.join(', ')}${this.where(values)}${ret}`, values };
    }
    return { sql: `delete from ${t}${this.where(values)}${ret}`, values };
  }

  private async exec(): Promise<DbResult<T>> {
    try {
      const { sql, values } = this.build();
      const r = await this.run((c) => c.query(sql, values));
      const reads = this.mode === 'select' || this.returning;
      if (!reads) return { data: null as T, error: null };
      if (this.shape === 'many') return { data: r.rows as T, error: null };
      if (this.shape === 'maybe') {
        if (r.rows.length > 1) {
          return { data: null, error: { code: 'PGRST116', message: 'Más de una fila', details: null, hint: null, status: 406 } };
        }
        return { data: (r.rows[0] ?? null) as T, error: null };
      }
      if (r.rows.length !== 1) {
        return { data: null, error: { code: 'PGRST116', message: 'Se esperaba una fila', details: null, hint: null, status: 406 } };
      }
      return { data: r.rows[0] as T, error: null };
    } catch (e) {
      return { data: null, error: toError(e) };
    }
  }

  then<A = DbResult<T>, B = never>(
    onfulfilled?: ((value: DbResult<T>) => A | PromiseLike<A>) | null,
    onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return this.exec().then(onfulfilled, onrejected);
  }
}

export type DbClient = {
  from(table: string): Query<Row[]>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<DbResult<any>>;
  auth: {
    getUser(): Promise<{ data: { user: { id: string; email: string | null } | null }; error: null }>;
  };
};

export function createDbClient(pool: Pool, who: Identity): DbClient {
  const run = <R,>(fn: (c: PoolClient) => Promise<R>) => runAs(pool, who, fn);
  return {
    from: (table) => new Query(run, table),
    rpc: async (fn, args = {}) => {
      try {
        const keys = Object.keys(args);
        const call = `public.${ident(fn)}(${keys.map((k, i) => `${ident(k)} := $${i + 1}`).join(', ')})`;
        const values = keys.map((k) => param(args[k]));
        const data = await run(async (c) => {
          const meta = await c.query(
            `select proretset, prorettype = 'void'::regtype as isvoid from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace limit 1`,
            [fn],
          );
          if (meta.rows[0]?.proretset) return (await c.query(`select * from ${call}`, values)).rows;
          const r = await c.query(`select ${call} as r`, values);
          return meta.rows[0]?.isvoid ? null : (r.rows[0]?.r ?? null);
        });
        return { data, error: null };
      } catch (e) {
        return { data: null, error: toError(e) };
      }
    },
    auth: { getUser: async () => ({ data: { user: who.user ?? null }, error: null }) },
  };
}
