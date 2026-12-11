import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { getPool } from '@/lib/db/pool';
import { requireSecret } from './session';

export const CODE_TTL_MINUTES = 10;
export const MAX_ATTEMPTS = 5;
export const MAX_REQUESTS_PER_15_MIN = 5;

export function newCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

/** El código nunca se guarda: solo un hash ligado al correo y al secreto de la app. */
export function hashCode(email: string, code: string, secret = requireSecret(process.env.SESSION_SECRET)): string {
  return createHash('sha256').update(`${secret}:${email}:${code}`).digest('hex');
}

export type RequestResult = { ok: true; code: string } | { ok: false; reason: 'rate_limited' };

/** Crea un código nuevo (el anterior sigue valiendo hasta vencer, pero solo el más reciente se comprueba). */
export async function issueCode(rawEmail: string): Promise<RequestResult> {
  const email = rawEmail.trim().toLowerCase();
  const pool = getPool();
  const { rows } = await pool.query(
    `select count(*)::int as n from public.login_codes where email = $1 and created_at > now() - interval '15 minutes'`,
    [email],
  );
  if (rows[0].n >= MAX_REQUESTS_PER_15_MIN) return { ok: false, reason: 'rate_limited' };
  const code = newCode();
  await pool.query(
    `insert into public.login_codes (email, code_hash, expires_at) values ($1, $2, now() + make_interval(mins => $3))`,
    [email, hashCode(email, code), CODE_TTL_MINUTES],
  );
  return { ok: true, code };
}

export type VerifyResult = { ok: true; user: { id: string; email: string } } | { ok: false };

/**
 * Comprueba el código más reciente sin usar y sin vencer. Cada fallo suma un intento; al llegar
 * a MAX_ATTEMPTS el código se quema. Al acertar se consume y se crea la cuenta si es la primera vez.
 */
export async function verifyCode(rawEmail: string, rawCode: string): Promise<VerifyResult> {
  const email = rawEmail.trim().toLowerCase();
  const code = rawCode.replace(/\s/g, '');
  const client = await getPool().connect();
  try {
    await client.query('begin');
    const { rows } = await client.query(
      `select id, code_hash, attempts from public.login_codes
        where email = $1 and consumed_at is null and expires_at > now()
        order by created_at desc limit 1 for update`,
      [email],
    );
    const row = rows[0];
    if (!row || row.attempts >= MAX_ATTEMPTS) {
      await client.query('commit');
      return { ok: false };
    }
    const given = Buffer.from(hashCode(email, code));
    const expected = Buffer.from(row.code_hash as string);
    const match = given.length === expected.length && timingSafeEqual(given, expected);
    if (!match) {
      await client.query('update public.login_codes set attempts = attempts + 1 where id = $1', [row.id]);
      await client.query('commit');
      return { ok: false };
    }
    await client.query('update public.login_codes set consumed_at = now() where id = $1', [row.id]);
    const u = await client.query(
      `insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id`,
      [email],
    );
    await client.query('commit');
    return { ok: true, user: { id: u.rows[0].id as string, email } };
  } catch (e) {
    await client.query('rollback').catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
}
