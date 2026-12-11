import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { as, closePool, sudo } from './helpers';
import { actors, E, H, I, L, M, seed, U } from './seed';

beforeEach(seed);
afterAll(closePool);

const ids = (rows: Record<string, unknown>[]) => rows.map((r) => r.id as string).sort();
type K = keyof typeof actors;

describe('lectura de lista, semana y respuestas', () => {
  // [actor, ve lista/artículos/eventos propios, ve las respuestas del onboarding]
  const table: [K, boolean, boolean][] = [
    ['aAdmin', true, true],
    ['aMember', true, true],
    ['aStaff', true, false], // el personal de apoyo ve lista y semana, no las respuestas
    ['bAdmin', true, true],
    ['bMember', true, true],
    ['bStaff', true, false],
    ['outsider', false, false],
  ];
  it.each(table)('%s', async (who, seesData, seesAnswers) => {
    const own = who.startsWith('b') ? 'b' : 'a';
    await as(actors[who], async (s) => {
      const lists = ids((await s.run('select id from public.shopping_lists')).rows);
      const items = ids((await s.run('select id from public.shopping_items')).rows);
      const events = ids((await s.run('select id from public.events')).rows);
      const answers = (await s.run('select household_id from public.onboarding_answers')).rows;
      expect(lists).toEqual(seesData ? [L[own]] : []);
      expect(items).toEqual(seesData ? [I[own]] : []);
      expect(events).toEqual(seesData ? [E[own]] : []);
      expect(answers.map((r) => r.household_id)).toEqual(seesAnswers ? [H[own]] : []);
    });
  });

  it('anónimo no lee ninguna tabla nueva', async () => {
    await as(actors.anon, async (s) => {
      for (const t of ['onboarding_answers', 'shopping_lists', 'shopping_items', 'events', 'product_events']) {
        expect((await s.run(`select * from public.${t}`)).error, t).toMatch(/^42501/);
      }
    });
  });
});

describe('escritura por rol (hogar propio)', () => {
  const roles = [['aAdmin', true], ['aMember', true], ['aStaff', false]] as const;

  it.each(roles)('%s: agregar artículo → %s', async (who, allowed) => {
    await as(actors[who], async (s) => {
      const r = await s.run(
        `insert into public.shopping_items (household_id, list_id, name, store) values ($1,$2,'Leche','super')`, [H.a, L.a]);
      if (allowed) expect(r.error).toBeNull(); else expect(r.error).toMatch(/^42501/);
    });
  });
  it.each(roles)('%s: editar y marcar un artículo → %s', async (who, allowed) => {
    await as(actors[who], async (s) => {
      const r = await s.run(`update public.shopping_items set checked = true, name = 'Jitomate bola' where id = $1`, [I.a]);
      expect(r.rowCount).toBe(allowed ? 1 : 0);
    });
  });
  it.each(roles)('%s: quitar un artículo → %s', async (who, allowed) => {
    await as(actors[who], async (s) => {
      expect((await s.run(`delete from public.shopping_items where id = $1`, [I.a])).rowCount).toBe(allowed ? 1 : 0);
    });
  });
  it.each(roles)('%s: mover un evento → %s', async (who, allowed) => {
    await as(actors[who], async (s) => {
      const r = await s.run(`update public.events set starts_at = '2027-01-05T15:00:00Z' where id = $1`, [E.a]);
      expect(r.rowCount).toBe(allowed ? 1 : 0);
    });
  });
  it.each(roles)('%s: quitar un evento → %s', async (who, allowed) => {
    await as(actors[who], async (s) => {
      expect((await s.run(`delete from public.events where id = $1`, [E.a])).rowCount).toBe(allowed ? 1 : 0);
    });
  });
  it.each(roles)('%s: agregar un evento → %s', async (who, allowed) => {
    await as(actors[who], async (s) => {
      const r = await s.run(
        `insert into public.events (household_id, title, starts_at) values ($1,'Dentista','2027-01-06T16:00:00Z')`, [H.a]);
      if (allowed) expect(r.error).toBeNull(); else expect(r.error).toMatch(/^42501/);
    });
  });
});

describe('aislamiento entre hogares', () => {
  const intruders: K[] = ['bAdmin', 'bMember', 'bStaff', 'outsider'];
  it.each(intruders)('%s no puede tocar lista ni semana del hogar A', async (who) => {
    await as(actors[who], async (s) => {
      expect((await s.run(`update public.shopping_items set name = 'x' where id = $1`, [I.a])).rowCount).toBe(0);
      expect((await s.run(`delete from public.shopping_items where id = $1`, [I.a])).rowCount).toBe(0);
      expect((await s.run(`update public.events set title = 'x' where id = $1`, [E.a])).rowCount).toBe(0);
      expect((await s.run(`delete from public.events where id = $1`, [E.a])).rowCount).toBe(0);
      expect((await s.run(
        `insert into public.shopping_items (household_id, list_id, name, store) values ($1,$2,'x','super')`, [H.a, L.a])).error).toMatch(/^42501/);
      expect((await s.run(
        `insert into public.events (household_id, title, starts_at) values ($1,'x','2027-01-06T16:00:00Z')`, [H.a])).error).toMatch(/^42501/);
    });
    expect(await sudo(`select 1 from public.shopping_items where id = $1 and name = 'Jitomate'`, [I.a])).toHaveLength(1);
  });

  it('un artículo no puede apuntar a la lista de otro hogar', async () => {
    await as(actors.aAdmin, async (s) => {
      const r = await s.run(
        `insert into public.shopping_items (household_id, list_id, name, store) values ($1,$2,'x','super')`, [H.a, L.b]);
      expect(r.error).toMatch(/^23503/);
    });
  });

  it('un evento no puede apuntar a un integrante de otro hogar', async () => {
    await as(actors.aAdmin, async (s) => {
      const r = await s.run(
        `insert into public.events (household_id, title, starts_at, member_id) values ($1,'x','2027-01-06T16:00:00Z',$2)`, [H.a, M.bMember]);
      expect(r.error).toMatch(/^23503/);
      const move = await s.run(`update public.events set member_id = $1 where id = $2`, [M.bMember, E.a]);
      expect(move.error).toMatch(/^23503/);
    });
  });

  it('no se puede mover un artículo o evento a otro hogar con UPDATE', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`update public.shopping_items set household_id = $1 where id = $2`, [H.b, I.a])).error).toMatch(/^42501/);
      expect((await s.run(`update public.events set household_id = $1 where id = $2`, [H.b, E.a])).error).toMatch(/^42501/);
    });
  });

  it('al quitar a un integrante, sus eventos se quedan sin dueño pero en el hogar', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`delete from public.household_members where id = $1`, [M.aMember])).rowCount).toBe(1);
      const e = await s.run(`select household_id, member_id from public.events where id = $1`, [E.a]);
      expect(e.rows).toEqual([{ household_id: H.a, member_id: null }]);
    });
  });
});

describe('save_onboarding', () => {
  const kids = [{ name: 'Mateo', age: 7 }, { name: 'Inés', age: 2 }];
  const items = [
    { name: 'Jitomate', quantity: '2 kg', category: 'verduras', store: 'tianguis' },
    { name: 'Leche', quantity: '6 l', category: 'lacteos', store: 'super' },
  ];
  const events = [
    { title: 'Plan de la semana', starts_at: '2027-01-10T16:00:00Z', ends_at: '2027-01-10T16:10:00Z', kind: 'plan', kid_index: null },
    { title: 'Escuela de Mateo', starts_at: '2027-01-05T14:00:00Z', ends_at: '2027-01-05T20:00:00Z', kind: 'escuela', kid_index: 0 },
  ];
  const call = (s: { run: (sql: string, p?: unknown[]) => Promise<{ error: string | null; rows: Record<string, unknown>[] }> },
    over: Partial<{ size: number; shop: string; day: number; kids: unknown; items: unknown; events: unknown }> = {}) =>
    s.run('select public.save_onboarding($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7::jsonb) as h', [
      over.size ?? 4, over.shop ?? 'ambos', over.day ?? 0, '2027-01-04',
      JSON.stringify(over.kids ?? kids), JSON.stringify(over.items ?? items), JSON.stringify(over.events ?? events),
    ]);

  async function freshAdmin() {
    // Un hogar nuevo sin onboarding: la persona sin hogar lo crea.
    await sudo(`insert into public.households (id, name, created_by) values ('00000000-0000-4000-8000-000000000999','Nueva',$1)`, [U.outsider]);
    await sudo(`insert into public.household_members (household_id, user_id, display_name, role, color_index)
                values ('00000000-0000-4000-8000-000000000999',$1,'Nuria','admin',1)`, [U.outsider]);
    return '00000000-0000-4000-8000-000000000999';
  }

  it('crea respuestas, niños sin cuenta con color y año, lista y semana', async () => {
    const h = await freshAdmin();
    await as(actors.outsider, async (s) => {
      expect((await call(s)).error).toBeNull();
      const members = (await s.run(`select display_name, user_id, color_index, birth_year from public.household_members order by created_at, display_name`)).rows;
      const nowYear = new Date().getFullYear();
      expect(members.filter((m) => m.user_id === null).map((m) => [m.display_name, m.birth_year]).sort())
        .toEqual([['Inés', nowYear - 2], ['Mateo', nowYear - 7]]);
      expect(new Set(members.map((m) => m.color_index)).size).toBe(3);
      expect((await s.run('select household_size, shop_preference, plan_day from public.onboarding_answers')).rows)
        .toEqual([{ household_size: 4, shop_preference: 'ambos', plan_day: 0 }]);
      expect((await s.run('select name, source, position from public.shopping_items order by position')).rows)
        .toEqual([{ name: 'Jitomate', source: 'sugerido', position: 0 }, { name: 'Leche', source: 'sugerido', position: 1 }]);
      const ev = (await s.run(`select e.title, m.display_name as quien from public.events e left join public.household_members m on m.id = e.member_id order by e.starts_at`)).rows;
      expect(ev).toEqual([{ title: 'Escuela de Mateo', quien: 'Mateo' }, { title: 'Plan de la semana', quien: null }]);
    });
    void h;
  });

  it('solo se puede una vez', async () => {
    await freshAdmin();
    await as(actors.outsider, async (s) => {
      expect((await call(s)).error).toBeNull();
      expect((await call(s)).error).toMatch(/already_onboarded/);
    });
  });

  it('solo el administrador: member, staff, sin hogar y anónimo no pueden', async () => {
    for (const who of ['aMember', 'aStaff'] as const) {
      await as(actors[who], async (s) => { expect((await call(s)).error, who).toMatch(/forbidden/); });
    }
    await as(actors.outsider, async (s) => { expect((await call(s)).error).toMatch(/forbidden/); });
    await as(actors.anon, async (s) => { expect((await call(s)).error).toMatch(/^42501/); });
    // El administrador de A ya hizo el onboarding (sembrado): no puede repetirlo.
    await as(actors.aAdmin, async (s) => { expect((await call(s)).error).toMatch(/already_onboarded/); });
  });

  it.each([
    ['personas en casa = 0', { size: 0 }, /^23514/],
    ['tienda desconocida', { shop: 'mercado' }, /^23514/],
    ['día fuera de rango', { day: 9 }, /^23514/],
    ['niño de 30 años', { kids: [{ name: 'X', age: 30 }] }, /invalid_input/],
    ['más de 12 niños', { kids: Array.from({ length: 13 }, (_, i) => ({ name: `N${i}`, age: 5 })) }, /invalid_input/],
    ['más de 60 artículos', { items: Array.from({ length: 61 }, (_, i) => ({ name: `A${i}`, store: 'super' })) }, /invalid_input/],
    ['artículo con tienda inválida', { items: [{ name: 'A', store: 'tienda' }] }, /^23514/],
    ['evento con fin antes del inicio', { events: [{ title: 'X', starts_at: '2027-01-05T14:00:00Z', ends_at: '2027-01-05T13:00:00Z' }] }, /^23514/],
    ['niño sin nombre', { kids: [{ name: '  ', age: 5 }] }, /^23514/],
  ])('rechaza: %s', async (_label, over, pattern) => {
    await freshAdmin();
    await as(actors.outsider, async (s) => {
      expect((await call(s, over as never)).error).toMatch(pattern);
      // Todo o nada: no queda nada a medias.
      expect((await s.run('select 1 from public.onboarding_answers')).rows).toHaveLength(0);
    });
  });

  it('con más niños que colores libres, los últimos quedan sin color', async () => {
    await freshAdmin();
    await as(actors.outsider, async (s) => {
      const many = Array.from({ length: 7 }, (_, i) => ({ name: `N${i}`, age: 8 }));
      expect((await call(s, { kids: many })).error).toBeNull();
      const colors = (await s.run('select color_index from public.household_members where user_id is null')).rows.map((r) => r.color_index);
      expect(colors.filter((c) => c === null)).toHaveLength(2);
    });
  });
});

describe('track_event', () => {
  it('registra con el hogar de la persona; nadie lo lee directamente', async () => {
    await as(actors.aMember, async (s) => {
      expect((await s.run(`select public.track_event('onboarding_completed', '{"elapsed_ms": 90000}'::jsonb)`)).error).toBeNull();
      expect((await s.run('select * from public.product_events')).error).toMatch(/^42501/);
    });
  });
  it('rechaza nombres inválidos, propiedades enormes y anónimos', async () => {
    await as(actors.aMember, async (s) => {
      expect((await s.run(`select public.track_event('Nombre Raro')`)).error).toMatch(/^23514/);
      expect((await s.run(`select public.track_event('ok', $1::jsonb)`, [JSON.stringify({ x: 'a'.repeat(3000) })])).error).toMatch(/invalid_input/);
      expect((await s.run(`select public.track_event('ok', '[1]'::jsonb)`)).error).toMatch(/invalid_input/);
    });
    await as(actors.anon, async (s) => {
      expect((await s.run(`select public.track_event('ok')`)).error).toMatch(/^42501/);
    });
  });
});
