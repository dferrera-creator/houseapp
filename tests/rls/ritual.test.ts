import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { as, closePool, sudo } from './helpers';
import { actors, H, I, L, M, P, S, seed, U } from './seed';

beforeEach(seed);
afterAll(closePool);

type K = keyof typeof actors;
const ids = (rows: Record<string, unknown>[]) => rows.map((r) => r.id as string).sort();

describe('lectura: despensa, contactos y planes enviados', () => {
  // [actor, despensa, contactos de correo, planes enviados]
  const table: [K, boolean, boolean, boolean][] = [
    ['aAdmin', true, true, true],
    ['aMember', true, false, true],
    ['aStaff', true, false, true],
    ['bAdmin', true, true, true],
    ['outsider', false, false, false],
  ];
  it.each(table)('%s', async (who, pantry, contacts, plans) => {
    const own = who.startsWith('b') ? 'b' : 'a';
    await as(actors[who], async (s) => {
      expect(ids((await s.run('select id from public.pantry_items')).rows)).toEqual(pantry ? [P[own]] : []);
      expect((await s.run('select member_id from public.member_contacts')).rows).toHaveLength(contacts ? 1 : 0);
      expect(ids((await s.run('select id from public.plan_sends')).rows)).toEqual(plans ? [S[own]] : []);
    });
  });

  it('anónimo no lee ninguna tabla nueva', async () => {
    await as(actors.anon, async (s) => {
      for (const t of ['pantry_items', 'member_contacts', 'plan_sends']) {
        expect((await s.run(`select * from public.${t}`)).error, t).toMatch(/^42501/);
      }
    });
  });
});

describe('escritura por rol', () => {
  const roles = [['aAdmin', true], ['aMember', true], ['aStaff', false]] as const;

  it.each(roles)('%s: agregar a la despensa → %s', async (who, ok) => {
    await as(actors[who], async (s) => {
      const r = await s.run(`insert into public.pantry_items (household_id, name, store) values ($1,'Frijol','super')`, [H.a]);
      if (ok) expect(r.error).toBeNull(); else expect(r.error).toMatch(/^42501/);
    });
  });
  it.each(roles)('%s: marcar "me falta" → %s', async (who, ok) => {
    await as(actors[who], async (s) => {
      const r = await s.run(`update public.pantry_items set status = 'falta' where id = $1`, [P.a]);
      expect(r.rowCount).toBe(ok ? 1 : 0);
    });
  });
  it.each(roles)('%s: marcar artículo como "siempre" → %s', async (who, ok) => {
    await as(actors[who], async (s) => {
      const r = await s.run(`update public.shopping_items set recurring = true where id = $1`, [I.a]);
      expect(r.rowCount).toBe(ok ? 1 : 0);
    });
  });
  it.each(roles)('%s: repetir un evento cada semana → %s', async (who, ok) => {
    await as(actors[who], async (s) => {
      const r = await s.run(`update public.events set recurrence = 'weekly' where household_id = $1`, [H.a]);
      expect(r.rowCount).toBe(ok ? 1 : 0);
    });
  });
  it('la despensa no admite el mismo producto dos veces en un hogar', async () => {
    await as(actors.aAdmin, async (s) => {
      const r = await s.run(`insert into public.pantry_items (household_id, name, store) values ($1,' ARROZ ','super')`, [H.a]);
      expect(r.error).toMatch(/^23505/);
    });
  });

  it.each([['aAdmin', true], ['aMember', false], ['aStaff', false]] as const)(
    '%s: agregar el correo de alguien sin cuenta → %s', async (who, ok) => {
      await as(actors[who], async (s) => {
        const r = await s.run(`insert into public.member_contacts (member_id, household_id, email) values ($1,$2,'tio@example.com')`, [M.aMember, H.a]);
        if (ok) expect(r.error).toBeNull(); else expect(r.error).toMatch(/^42501/);
      });
    });
  it('un correo mal escrito se rechaza', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`insert into public.member_contacts (member_id, household_id, email) values ($1,$2,'no es un correo')`, [M.aMember, H.a])).error).toMatch(/^23514/);
    });
  });
  it('un contacto no puede apuntar a un integrante de otro hogar', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`insert into public.member_contacts (member_id, household_id, email) values ($1,$2,'x@example.com')`, [M.bMember, H.a])).error).toMatch(/^23503/);
    });
  });
  it.each(['aAdmin', 'aMember', 'aStaff'] as const)('%s no escribe planes enviados directamente', async (who) => {
    await as(actors[who], async (s) => {
      expect((await s.run(`insert into public.plan_sends (household_id, week_start, snapshot) values ($1,'2027-01-11','{}')`, [H.a])).error).toMatch(/^42501/);
      expect((await s.run(`delete from public.plan_sends where id = $1`, [S.a])).error).toMatch(/^42501/);
    });
  });
});

describe('aislamiento entre hogares', () => {
  it.each(['bAdmin', 'bMember', 'bStaff', 'outsider'] as const)('%s no toca despensa, contactos ni planes de A', async (who) => {
    await as(actors[who], async (s) => {
      expect((await s.run(`update public.pantry_items set status = 'falta' where id = $1`, [P.a])).rowCount).toBe(0);
      expect((await s.run(`delete from public.pantry_items where id = $1`, [P.a])).rowCount).toBe(0);
      expect((await s.run(`update public.member_contacts set email = 'x@example.com' where household_id = $1`, [H.a])).rowCount).toBe(0);
      expect((await s.run(`delete from public.member_contacts where household_id = $1`, [H.a])).rowCount).toBe(0);
      expect((await s.run(`insert into public.pantry_items (household_id, name, store) values ($1,'x','super')`, [H.a])).error).toMatch(/^42501/);
    });
  });
});

describe('open_week', () => {
  const NEXT = '2027-01-11';

  it('copia lo recurrente y lo que quedó sin comprar, y deja fuera lo ya comprado', async () => {
    await sudo(`insert into public.shopping_items (household_id, list_id, name, store, checked, recurring) values
      ($1,$2,'Leche','super',true,true), ($1,$2,'Huevo','tianguis',true,false), ($1,$2,'Pan','super',false,false)`, [H.a, L.a]);
    await as(actors.aAdmin, async (s) => {
      const r = await s.run(`select public.open_week($1) as id`, [NEXT]);
      expect(r.error).toBeNull();
      const list = r.rows[0]!.id as string;
      const items = await s.run(`select name, checked, recurring, source from public.shopping_items where list_id = $1 order by name`, [list]);
      // Jitomate (sin comprar), Leche (recurrente, vuelve sin marcar) y Pan (sin comprar)
      expect(items.rows.map((i) => i.name)).toEqual(['Jitomate', 'Leche', 'Pan']);
      expect(items.rows.every((i) => i.checked === false && i.source === 'sugerido')).toBe(true);
      expect(items.rows.find((i) => i.name === 'Leche')!.recurring).toBe(true);
    });
  });

  it('es idempotente: abrirla dos veces no duplica la lista ni los artículos', async () => {
    await as(actors.aMember, async (s) => {
      const a = (await s.run(`select public.open_week($1) as id`, [NEXT])).rows[0]!.id;
      const b = (await s.run(`select public.open_week($1) as id`, [NEXT])).rows[0]!.id;
      expect(a).toBe(b);
      expect((await s.run(`select count(*)::int as n from public.shopping_items where list_id = $1`, [a])).rows[0]!.n).toBe(1);
    });
  });

  it('el personal de apoyo, quien no tiene hogar y anónimo no pueden abrirla', async () => {
    for (const who of ['aStaff', 'outsider'] as const) {
      await as(actors[who], async (s) => {
        expect((await s.run(`select public.open_week($1)`, [NEXT])).error, who).toMatch(/^42501/);
      });
    }
    await as(actors.anon, async (s) => {
      expect((await s.run(`select public.open_week($1)`, [NEXT])).error).toMatch(/^42501/);
    });
  });

  it('copia solo del propio hogar', async () => {
    await as(actors.bAdmin, async (s) => {
      const list = (await s.run(`select public.open_week($1) as id`, [NEXT])).rows[0]!.id as string;
      const hs = await s.run(`select distinct household_id from public.shopping_items where list_id = $1`, [list]);
      expect(hs.rows).toEqual([{ household_id: H.b }]);
    });
  });
});

describe('record_plan_send', () => {
  const snap = JSON.stringify({ week: '2027-01-11', items: ['Leche'] });

  it('el administrador guarda el plan y recibe los destinatarios con correo', async () => {
    await as(actors.aAdmin, async (s) => {
      const r = await s.run(`select public.record_plan_send('2027-01-11', $1::jsonb) as r`, [snap]);
      expect(r.error).toBeNull();
      const emails = (r.rows[0]!.r as { email: string }[]).map((x) => x.email).sort();
      expect(emails).toEqual(['aadmin@example.com', 'abuela-a@example.com', 'amember@example.com', 'astaff@example.com']);
      const saved = await s.run(`select recipient_count, sent_by from public.plan_sends where week_start = '2027-01-11'`);
      expect(saved.rows).toEqual([{ recipient_count: 4, sent_by: U.aAdmin }]);
    });
  });

  it('nunca incluye correos de otro hogar', async () => {
    await as(actors.aAdmin, async (s) => {
      const r = await s.run(`select public.record_plan_send('2027-01-11', $1::jsonb) as r`, [snap]);
      expect(JSON.stringify(r.rows[0]!.r)).not.toMatch(/-b@|badmin|bmember|bstaff/);
    });
  });

  it.each(['aMember', 'aStaff', 'bMember', 'outsider'] as const)('%s no puede enviar el plan', async (who) => {
    await as(actors[who], async (s) => {
      const r = await s.run(`select public.record_plan_send('2027-01-11', $1::jsonb)`, [snap]);
      expect(r.error).toMatch(/^42501/);
    });
    expect(await sudo(`select 1 from public.plan_sends where week_start = '2027-01-11'`)).toHaveLength(0);
  });

  it('rechaza una instantánea que no es un objeto', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`select public.record_plan_send('2027-01-11', '[]'::jsonb)`)).error).toMatch(/^22023/);
    });
  });
});

describe('plan_recipients', () => {
  it('el administrador ve a todos sus integrantes, con y sin correo, y nadie de otro hogar', async () => {
    await as(actors.aAdmin, async (s) => {
      const r = await s.run(`select public.plan_recipients() as r`);
      expect(r.error).toBeNull();
      const rows = r.rows[0]!.r as { member_id: string; name: string; email: string | null }[];
      expect(rows).toHaveLength(4);
      expect(rows.filter((x) => x.email).map((x) => x.email).sort()).toEqual(
        ['aadmin@example.com', 'abuela-a@example.com', 'amember@example.com', 'astaff@example.com']);
      expect(JSON.stringify(rows)).not.toMatch(/-b@|badmin|bmember|bstaff/);
    });
  });
  it.each(['aMember', 'aStaff', 'outsider'] as const)('%s no puede pedirlos', async (who) => {
    await as(actors[who], async (s) => {
      expect((await s.run(`select public.plan_recipients()`)).error).toMatch(/^42501/);
    });
  });
  it('anónimo tampoco', async () => {
    await as(actors.anon, async (s) => {
      expect((await s.run(`select public.plan_recipients()`)).error).toMatch(/^42501/);
    });
  });
});
