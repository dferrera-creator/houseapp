import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { as, closePool, sudo } from './helpers';
import { actors, H, seed } from './seed';

beforeEach(seed);
afterAll(closePool);

const T = { a: '00000000-0000-4000-8000-000000000701', b: '00000000-0000-4000-8000-000000000702' };

async function data() {
  for (const [id, h] of [[T.a, H.a], [T.b, H.b]] as const) {
    await sudo(`insert into public.transactions (id, household_id, kind, amount_cents, category, occurred_on) values ($1,$2,'expense',25000,'despensa','2027-04-02')`, [id, h]);
    await sudo(`insert into public.budgets (household_id, category, limit_cents) values ($1,'despensa',500000)`, [h]);
  }
}

describe('presupuesto: lectura', () => {
  it.each([['aAdmin', 1], ['aMember', 1], ['aStaff', 0], ['bAdmin', 1], ['outsider', 0]] as const)('%s ve %i movimiento(s) y presupuesto(s)', async (who, n) => {
    await data();
    await as(actors[who], async (s) => {
      expect((await s.run('select id from public.transactions')).rows).toHaveLength(n);
      expect((await s.run('select 1 from public.budgets')).rows).toHaveLength(n);
    });
  });
  it('anónimo no lee', async () => {
    await as(actors.anon, async (s) => {
      expect((await s.run('select 1 from public.transactions')).error).toMatch(/^42501/);
      expect((await s.run('select 1 from public.budgets')).error).toMatch(/^42501/);
    });
  });
});

describe('presupuesto: escritura', () => {
  const ins = `insert into public.transactions (household_id, kind, amount_cents, category, occurred_on) values ($1,'income',1500000,'salario','2027-04-01')`;
  it.each([['aAdmin', true], ['aMember', true], ['aStaff', false], ['bAdmin', false], ['outsider', false]] as const)('%s registra un ingreso en A: %s', async (who, ok) => {
    await as(actors[who], async (s) => {
      const r = await s.run(ins, [H.a]);
      if (ok) expect(r.error).toBeNull(); else expect(r.error).toMatch(/^42501/);
    });
  });
  it('rechaza monto cero o negativo, y categoría que no corresponde al tipo', async () => {
    await as(actors.aAdmin, async (s) => {
      const q = (kind: string, cents: number, cat: string) =>
        s.run(`insert into public.transactions (household_id, kind, amount_cents, category, occurred_on) values ($1,$2,$3,$4,'2027-04-01')`, [H.a, kind, cents, cat]);
      expect((await q('expense', 0, 'despensa')).error).toMatch(/^23514/);
      expect((await q('expense', -5, 'despensa')).error).toMatch(/^23514/);
      expect((await q('income', 100, 'despensa')).error).toMatch(/^23514/);
      expect((await q('expense', 100, 'salario')).error).toMatch(/^23514/);
      expect((await q('expense', 100, 'inventada')).error).toMatch(/^23514/);
      expect((await q('expense', 100, 'despensa')).error).toBeNull();
    });
  });
  it('no se edita, borra ni mueve de hogar un movimiento ajeno o como apoyo', async () => {
    await data();
    for (const who of ['bAdmin', 'aStaff'] as const) {
      await as(actors[who], async (s) => {
        expect((await s.run(`update public.transactions set amount_cents = 1 where id = $1 returning id`, [T.a])).rows).toHaveLength(0);
        expect((await s.run(`delete from public.transactions where id = $1 returning id`, [T.a])).rows).toHaveLength(0);
      });
    }
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`update public.transactions set household_id = $2 where id = $1`, [T.a, H.b])).error).toMatch(/^42501/);
    });
  });
  it('created_by sale de la sesión y no se puede escribir', async () => {
    await as(actors.aMember, async (s) => {
      expect((await s.run(`insert into public.transactions (household_id, kind, amount_cents, category, occurred_on, created_by) values ($1,'expense',100,'ocio','2027-04-01',$2)`, [H.a, actors.aAdmin.userId])).error).toMatch(/^42501/);
      expect((await s.run(`insert into public.transactions (household_id, kind, amount_cents, category, occurred_on) values ($1,'expense',100,'ocio','2027-04-01')`, [H.a])).error).toBeNull();
      await s.run('reset role');
      expect((await s.run(`select created_by from public.transactions where category = 'ocio'`)).rows[0]?.created_by).toBe(actors.aMember.userId);
    });
  });
  it('presupuesto: un límite por categoría y hogar, solo de gasto, y apoyo no escribe', async () => {
    await as(actors.aAdmin, async (s) => {
      const q = (cat: string, n: number) => s.run(`insert into public.budgets (household_id, category, limit_cents) values ($1,$2,$3)`, [H.a, cat, n]);
      expect((await q('ocio', 100000)).error).toBeNull();
      expect((await q('ocio', 5)).error).toMatch(/^23505/);
      expect((await q('salario', 5)).error).toMatch(/^23514/);
      expect((await q('hogar', 0)).error).toMatch(/^23514/);
    });
    await as(actors.aStaff, async (s) => {
      expect((await s.run(`insert into public.budgets (household_id, category, limit_cents) values ($1,'ocio',100)`, [H.a])).error).toMatch(/^42501/);
    });
  });
});
