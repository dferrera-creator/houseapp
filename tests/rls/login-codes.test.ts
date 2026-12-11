import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { closePool, sudo } from './helpers';
import { seed } from './seed';

process.env.SESSION_SECRET = 'secreto-de-pruebas-0123456789-abcdefghij';
process.env.DATABASE_URL = process.env.RLS_TEST_DB_URL;

type Codes = typeof import('../../src/lib/auth/codes');
let codes: Codes;
beforeAll(async () => {
  codes = await import('../../src/lib/auth/codes');
});
beforeEach(async () => {
  await seed();
  await sudo('truncate public.login_codes');
});
afterAll(async () => {
  const { getPool } = await import('../../src/lib/db/pool');
  await getPool().end();
  await closePool();
});

const EMAIL = 'nueva@example.com';

describe('códigos de acceso', () => {
  it('un código correcto entra, crea la cuenta y no se puede reusar', async () => {
    const r = await codes.issueCode(EMAIL);
    if (!r.ok) throw new Error('debía emitirse');
    const v = await codes.verifyCode(EMAIL, r.code);
    expect(v.ok).toBe(true);
    expect((await sudo(`select email from auth.users where email = $1`, [EMAIL])).length).toBe(1);
    expect((await codes.verifyCode(EMAIL, r.code)).ok).toBe(false);
  });

  it('la misma persona que vuelve a entrar conserva su cuenta', async () => {
    const a = await codes.issueCode(EMAIL);
    const first = a.ok ? await codes.verifyCode(EMAIL, a.code) : null;
    const b = await codes.issueCode(EMAIL);
    const second = b.ok ? await codes.verifyCode(EMAIL, b.code) : null;
    expect(first?.ok && second?.ok && first.user.id === second.user.id).toBe(true);
  });

  it('ignora mayúsculas del correo y espacios del código', async () => {
    const r = await codes.issueCode('Nueva@Example.com ');
    if (!r.ok) throw new Error();
    expect((await codes.verifyCode('NUEVA@example.com', `${r.code.slice(0, 3)} ${r.code.slice(3)}`)).ok).toBe(true);
  });

  it('un código equivocado falla y tras 5 intentos se quema aunque luego se acierte', async () => {
    const r = await codes.issueCode(EMAIL);
    if (!r.ok) throw new Error();
    const wrong = r.code === '000000' ? '111111' : '000000';
    for (let i = 0; i < codes.MAX_ATTEMPTS; i++) expect((await codes.verifyCode(EMAIL, wrong)).ok).toBe(false);
    expect((await codes.verifyCode(EMAIL, r.code)).ok).toBe(false);
  });

  it('un código vencido no sirve', async () => {
    const r = await codes.issueCode(EMAIL);
    if (!r.ok) throw new Error();
    await sudo(`update public.login_codes set expires_at = now() - interval '1 minute'`);
    expect((await codes.verifyCode(EMAIL, r.code)).ok).toBe(false);
  });

  it('un código de otro correo no sirve', async () => {
    const r = await codes.issueCode(EMAIL);
    if (!r.ok) throw new Error();
    expect((await codes.verifyCode('otra@example.com', r.code)).ok).toBe(false);
  });

  it('limita las solicitudes por correo', async () => {
    for (let i = 0; i < codes.MAX_REQUESTS_PER_15_MIN; i++) expect((await codes.issueCode(EMAIL)).ok).toBe(true);
    const r = await codes.issueCode(EMAIL);
    expect(r).toEqual({ ok: false, reason: 'rate_limited' });
  });

  it('en la base solo queda el hash, nunca el código', async () => {
    const r = await codes.issueCode(EMAIL);
    if (!r.ok) throw new Error();
    const rows = await sudo(`select code_hash from public.login_codes`);
    expect(JSON.stringify(rows)).not.toContain(r.code === '' ? 'x' : `"${r.code}"`);
    expect(rows[0]!.code_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('ningún rol de la API lee los códigos', async () => {
    const { as } = await import('./helpers');
    const { actors } = await import('./seed');
    for (const who of [actors.aAdmin, actors.anon, actors.service]) {
      await as(who, async (s) => {
        expect((await s.run('select 1 from public.login_codes')).error).toMatch(/^42501/);
      });
    }
  });
});
