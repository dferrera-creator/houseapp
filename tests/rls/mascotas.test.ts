import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { as, closePool, sudo } from './helpers';
import { actors, H, seed } from './seed';

beforeEach(seed);
afterAll(closePool);

const P = { a: '00000000-0000-4000-8000-000000000801', b: '00000000-0000-4000-8000-000000000802' };

async function data() {
  for (const [id, h] of [[P.a, H.a], [P.b, H.b]] as const) {
    await sudo(`insert into public.pets (id, household_id, name, species) values ($1,$2,'Rocky','perro')`, [id, h]);
    await sudo(`insert into public.pet_records (household_id, pet_id, kind, title, done_on, next_due) values ($1,$2,'vacuna','Rabia','2027-03-01','2028-03-01')`, [h, id]);
  }
}

describe('mascotas: lectura', () => {
  it.each([['aAdmin', 1], ['aMember', 1], ['aStaff', 1], ['bAdmin', 1], ['outsider', 0]] as const)('%s ve %i mascota(s) y expediente(s)', async (who, n) => {
    await data();
    await as(actors[who], async (s) => {
      const pets = (await s.run('select household_id from public.pets')).rows;
      expect(pets).toHaveLength(n);
      expect((await s.run('select 1 from public.pet_records')).rows).toHaveLength(n);
      if (who === 'bAdmin') expect(pets[0]?.household_id).toBe(H.b);
    });
  });
  it('anónimo no lee', async () => {
    await as(actors.anon, async (s) => {
      expect((await s.run('select 1 from public.pets')).error).toMatch(/^42501/);
      expect((await s.run('select 1 from public.pet_records')).error).toMatch(/^42501/);
    });
  });
});

describe('mascotas: escritura', () => {
  const ins = `insert into public.pets (household_id, name, species) values ($1,'Michi','gato')`;
  it.each([['aAdmin', true], ['aMember', true], ['aStaff', false], ['bAdmin', false], ['outsider', false]] as const)('%s agrega mascota en A: %s', async (who, ok) => {
    await as(actors[who], async (s) => {
      const r = await s.run(ins, [H.a]);
      if (ok) expect(r.error).toBeNull(); else expect(r.error).toMatch(/^42501/);
    });
  });
  it('valida especie, sexo y nombre', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`insert into public.pets (household_id, name, species) values ($1,'X','dragon')`, [H.a])).error).toMatch(/^23514/);
      expect((await s.run(`insert into public.pets (household_id, name, species, sex) values ($1,'X','gato','otro')`, [H.a])).error).toMatch(/^23514/);
      expect((await s.run(`insert into public.pets (household_id, name, species) values ($1,'   ','gato')`, [H.a])).error).toMatch(/^23514/);
    });
  });
  it('expediente: el peso exige gramos, la próxima fecha no puede ser anterior, y la mascota debe ser del mismo hogar', async () => {
    await data();
    await as(actors.aMember, async (s) => {
      const q = (pet: string, kind: string, done: string, next: string | null, grams: number | null, h = H.a) =>
        s.run(`insert into public.pet_records (household_id, pet_id, kind, title, done_on, next_due, weight_grams) values ($1,$2,$3,'T',$4,$5,$6)`, [h, pet, kind, done, next, grams]);
      expect((await q(P.a, 'peso', '2027-04-01', null, null)).error).toMatch(/^23514/);
      expect((await q(P.a, 'peso', '2027-04-01', null, 12500)).error).toBeNull();
      expect((await q(P.a, 'vacuna', '2027-04-01', '2027-03-01', null)).error).toMatch(/^23514/);
      expect((await q(P.b, 'vacuna', '2027-04-01', null, null)).error).toMatch(/^23503/);
      expect((await q(P.b, 'vacuna', '2027-04-01', null, null, H.b)).error).toMatch(/^42501/);
    });
  });
  it('el personal de apoyo no registra ni borra; otro hogar tampoco', async () => {
    await data();
    for (const who of ['aStaff', 'bAdmin'] as const) {
      await as(actors[who], async (s) => {
        expect((await s.run(`insert into public.pet_records (household_id, pet_id, kind, title, done_on) values ($1,$2,'consulta','X','2027-04-01')`, [H.a, P.a])).error).toMatch(/^42501/);
        expect((await s.run(`delete from public.pets where id = $1 returning id`, [P.a])).rows).toHaveLength(0);
        expect((await s.run(`update public.pets set name = 'X' where id = $1 returning id`, [P.a])).rows).toHaveLength(0);
      });
    }
  });
  it('al borrar una mascota se borra su expediente', async () => {
    await data();
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`delete from public.pets where id = $1 returning id`, [P.a])).rows).toHaveLength(1);
      expect((await s.run('select 1 from public.pet_records')).rows).toHaveLength(0);
      await s.run('reset role');
      expect((await s.run('select household_id from public.pet_records')).rows).toHaveLength(1); // el del hogar B sigue
    });
  });
});
