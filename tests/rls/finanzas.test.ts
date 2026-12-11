import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { as, closePool, sudo } from './helpers';
import { actors, H, seed } from './seed';

beforeEach(seed);
afterAll(closePool);

const B = { a: '00000000-0000-4000-8000-000000000501', b: '00000000-0000-4000-8000-000000000502' };

async function bills() {
  for (const [id, h] of [[B.a, H.a], [B.b, H.b]] as const) {
    await sudo(
      `insert into public.recurring_bills (id, household_id, name, amount_cents, frequency, due_day) values ($1,$2,'Luz',45000,'monthly',10)`,
      [id, h],
    );
  }
}

describe('finanzas: lectura', () => {
  const table: [keyof typeof actors, number][] = [
    ['aAdmin', 1], ['aMember', 1], ['aStaff', 0], ['bAdmin', 1], ['outsider', 0],
  ];
  it.each(table)('%s ve %i recibo(s)', async (who, n) => {
    await bills();
    await sudo(`insert into public.bill_payments (household_id, bill_id, due_date) values ($1,$2,'2027-03-10')`, [H.a, B.a]);
    await as(actors[who], async (s) => {
      const rows = (await s.run('select id, household_id from public.recurring_bills')).rows;
      expect(rows).toHaveLength(n);
      expect((await s.run('select id from public.bill_payments')).rows).toHaveLength(who === 'aAdmin' || who === 'aMember' ? 1 : 0);
    });
  });
  it('el servicio (avisos automáticos) sí lee recibos y pagos', async () => {
    await bills();
    await as(actors.service, async (s) => {
      expect((await s.run('select id from public.recurring_bills')).rows).toHaveLength(2);
      expect((await s.run('select id from public.bill_payments')).error).toBeNull();
    });
  });
  it('anónimo no lee', async () => {
    await as(actors.anon, async (s) => {
      expect((await s.run('select 1 from public.recurring_bills')).error).toMatch(/^42501/);
      expect((await s.run('select 1 from public.bill_payments')).error).toMatch(/^42501/);
    });
  });
});

describe('finanzas: escritura', () => {
  const ins = `insert into public.recurring_bills (household_id, name, frequency, due_day) values ($1,'Agua','monthly',5)`;
  it.each([['aAdmin', true], ['aMember', true], ['aStaff', false], ['bAdmin', false], ['outsider', false]] as const)(
    '%s crea recibo en el hogar A: %s', async (who, ok) => {
      await as(actors[who], async (s) => {
        const r = await s.run(ins, [H.a]);
        if (ok) expect(r.error).toBeNull(); else expect(r.error).toMatch(/^42501/);
      });
    });
  it('anual exige mes y el día debe estar entre 1 y 31', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`insert into public.recurring_bills (household_id, name, frequency, due_day) values ($1,'Predial','annual',5)`, [H.a])).error).toMatch(/^23514/);
      expect((await s.run(`insert into public.recurring_bills (household_id, name, frequency, due_day) values ($1,'X','monthly',32)`, [H.a])).error).toMatch(/^23514/);
    });
  });
  it('un recibo no se edita ni se borra desde otro hogar ni como apoyo', async () => {
    await bills();
    for (const who of ['bAdmin', 'aStaff'] as const) {
      await as(actors[who], async (s) => {
        expect((await s.run(`update public.recurring_bills set name = 'X' where id = $1 returning id`, [B.a])).rows).toHaveLength(0);
        expect((await s.run(`delete from public.recurring_bills where id = $1 returning id`, [B.a])).rows).toHaveLength(0);
      });
    }
    expect((await sudo(`select name from public.recurring_bills where id = $1`, [B.a]))[0]?.name).toBe('Luz');
  });
  it('household_id no se puede mover con update', async () => {
    await bills();
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`update public.recurring_bills set household_id = $2 where id = $1`, [B.a, H.b])).error).toMatch(/^42501/);
    });
  });
  it('marcar pagado: un solo pago por vencimiento, paid_by sale de la sesión y no de quien llama', async () => {
    await bills();
    await as(actors.aMember, async (s) => {
      const q = `insert into public.bill_payments (household_id, bill_id, due_date) values ($1,$2,'2027-03-10')`;
      expect((await s.run(q, [H.a, B.a])).error).toBeNull();
      expect((await s.run(q, [H.a, B.a])).error).toMatch(/^23505/);
      expect((await s.run(`insert into public.bill_payments (household_id, bill_id, due_date, paid_by) values ($1,$2,'2027-04-10',$3)`, [H.a, B.a, actors.aAdmin.userId])).error).toMatch(/^42501/);
      await s.run('reset role');
      const rows = (await s.run(`select paid_by from public.bill_payments`)).rows;
      expect(rows[0]?.paid_by).toBe(actors.aMember.userId);
    });
  });
  it('no se puede pagar un recibo de otro hogar, ni con household_id propio', async () => {
    await bills();
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`insert into public.bill_payments (household_id, bill_id, due_date) values ($1,$2,'2027-03-10')`, [H.a, B.b])).error).toMatch(/^23503/);
      expect((await s.run(`insert into public.bill_payments (household_id, bill_id, due_date) values ($1,$2,'2027-03-10')`, [H.b, B.b])).error).toMatch(/^42501/);
    });
  });
  it('desmarcar pago: integrante sí, apoyo no', async () => {
    await bills();
    await sudo(`insert into public.bill_payments (household_id, bill_id, due_date) values ($1,$2,'2027-03-10')`, [H.a, B.a]);
    await as(actors.aStaff, async (s) => {
      expect((await s.run(`delete from public.bill_payments returning id`)).rows).toHaveLength(0);
    });
    await as(actors.aMember, async (s) => {
      expect((await s.run(`delete from public.bill_payments returning id`)).rows).toHaveLength(1);
    });
  });
});
