import pg from 'pg';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createDbClient, type Identity } from '../../src/lib/db/client';
import { closePool } from './helpers';
import { H, I, L, seed, U } from './seed';

// Un solo cliente en el pool: si un rol "se quedara pegado", la siguiente consulta lo notaría.
const pool = new pg.Pool({ connectionString: process.env.RLS_TEST_DB_URL, max: 1 });
beforeEach(seed);
afterAll(async () => {
  await pool.end();
  await closePool();
});

const as = (id: Identity) => createDbClient(pool, id);
const user = (id: string): Identity => ({ role: 'authenticated', user: { id, email: `${id}@example.com` } });
const anon: Identity = { role: 'anon' };

describe('cliente de datos (misma forma que supabase-js) sobre RLS', () => {
  it('cada persona solo ve su hogar', async () => {
    const a = as(user(U.aAdmin));
    const own = await a.from('household_members').select('id').eq('household_id', H.a);
    expect(own.error).toBeNull();
    expect(own.data!.length).toBeGreaterThan(0);
    const other = await a.from('household_members').select('id').eq('household_id', H.b);
    expect(other.error).toBeNull();
    expect(other.data).toEqual([]);
  });

  it('el rol no se queda pegado entre consultas', async () => {
    await as(user(U.aAdmin)).from('households').select('id');
    const r = await as(anon).from('households').select('id');
    expect(r.error?.code).toBe('42501');
    const own = await as(user(U.aAdmin)).from('households').select('id');
    expect(own.data).toEqual([{ id: H.a }]);
  });

  it('une la relación a uno (households) por la convención <tabla>_id', async () => {
    const { data, error } = await as(user(U.aAdmin))
      .from('household_members')
      .select('id, role, households(id, name, timezone)')
      .eq('user_id', U.aAdmin)
      .maybeSingle();
    expect(error).toBeNull();
    expect(data.households).toMatchObject({ id: H.a, name: 'Casa A' });
    expect(data.role).toBe('admin');
  });

  it('insert devuelve filas solo si se pide select; update y delete respetan RLS', async () => {
    const member = as(user(U.aMember));
    const plain = await member.from('shopping_items').insert({ household_id: H.a, list_id: L.a, name: 'Pan', store: 'super' });
    expect(plain.error).toBeNull();
    expect(plain.data).toBeNull();
    const ret = await member.from('shopping_items').insert({ household_id: H.a, list_id: L.a, name: 'Leche', store: 'super' }).select('id, name').maybeSingle();
    expect(ret.data).toMatchObject({ name: 'Leche' });
    const upd = await member.from('shopping_items').update({ name: 'Leche entera' }).eq('id', ret.data.id).select('name').maybeSingle();
    expect(upd.data).toEqual({ name: 'Leche entera' });
    // El personal de apoyo solo lee: borrar no afecta nada.
    await as(user(U.aStaff)).from('shopping_items').delete().eq('id', ret.data.id);
    expect((await member.from('shopping_items').select('id').eq('id', ret.data.id)).data).toHaveLength(1);
    await member.from('shopping_items').delete().eq('id', ret.data.id);
    expect((await member.from('shopping_items').select('id').eq('id', ret.data.id)).data).toEqual([]);
  });

  it('inserta varias filas y respeta los valores por omisión', async () => {
    const r = await as(user(U.aAdmin))
      .from('shopping_items')
      .insert([
        { household_id: H.a, list_id: L.a, name: 'Uno', store: 'super' },
        { household_id: H.a, list_id: L.a, name: 'Dos', quantity: '2', store: 'super' },
      ])
      .select('name, quantity');
    expect(r.data).toEqual([
      { name: 'Uno', quantity: null },
      { name: 'Dos', quantity: '2' },
    ]);
  });

  it('filtros, orden y límite', async () => {
    const a = as(user(U.aAdmin));
    const members = await a.from('household_members').select('id, color_index').eq('household_id', H.a).order('color_index', { ascending: false }).limit(2);
    expect(members.data!.map((m: { color_index: number }) => m.color_index)).toEqual([4, 3]);
    const gt = await a.from('household_members').select('id').eq('household_id', H.a).gt('color_index', 2).lte('color_index', 3);
    expect(gt.data).toHaveLength(1);
    const isNull = await a.from('household_members').select('id').eq('household_id', H.a).is('user_id', null);
    expect(isNull.data).toHaveLength(1);
    const inn = await a.from('household_members').select('id').in('color_index', [1, 2]).eq('household_id', H.a);
    expect(inn.data).toHaveLength(2);
    const like = await a.from('household_members').select('id').eq('household_id', H.a).ilike('display_name', 'persona 20%');
    expect(like.data!.length).toBeGreaterThan(0);
  });

  it('single y maybeSingle avisan cuando hay de más o de menos', async () => {
    const a = as(user(U.aAdmin));
    expect((await a.from('household_members').select('id').eq('household_id', H.a).maybeSingle()).error?.code).toBe('PGRST116');
    expect((await a.from('household_members').select('id').eq('household_id', H.a).single()).error?.code).toBe('PGRST116');
    expect((await a.from('household_members').select('id').eq('household_id', H.b).maybeSingle()).data).toBeNull();
  });

  it('rpc: devuelve valores, nulos y errores con el código de Postgres', async () => {
    const ok = await as(user(U.aAdmin)).rpc('track_event', { p_name: 'prueba', p_props: { a: 1 } });
    expect(ok.error).toBeNull();
    expect(ok.data).toBeNull();
    const denied = await as(anon).rpc('track_event', { p_name: 'prueba', p_props: {} });
    expect(denied.error?.code).toMatch(/^(28000|42501)$/);
    const obj = await as(user(U.aAdmin)).rpc('plan_recipients');
    expect(Array.isArray(obj.data)).toBe(true);
  });

  it('un identificador raro no llega a la base', () => {
    expect(() => as(anon).from('households; drop table x')).toThrow();
    expect(() => as(user(U.aAdmin)).from('household_members').eq('a b', 1)).toThrow();
  });

  it('una persona sin identidad no consulta como authenticated', async () => {
    const r = await createDbClient(pool, { role: 'authenticated' }).from('households').select('id');
    expect(r.error).not.toBeNull();
  });
});
