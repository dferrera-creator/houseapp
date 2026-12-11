import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { as, closePool, sudo } from './helpers';
import { actors, H, M, seed } from './seed';

beforeEach(seed);
afterAll(closePool);

const C = { a: '00000000-0000-4000-8000-000000000601', b: '00000000-0000-4000-8000-000000000602' };
const R = { a: '00000000-0000-4000-8000-000000000611', b: '00000000-0000-4000-8000-000000000612' };

async function chores() {
  for (const [id, h, m] of [[C.a, H.a, M.aMember], [C.b, H.b, M.bMember]] as const) {
    await sudo(`insert into public.chores (id, household_id, title, member_id, weekday) values ($1,$2,'Sacar basura',$3,2)`, [id, h, m]);
  }
}
async function challenges() {
  for (const [id, h] of [[R.a, H.a], [R.b, H.b]] as const) {
    await sudo(`insert into public.challenges (id, household_id, title, goal, ends_on) values ($1,$2,'Leer 10 minutos',20,'2027-04-30')`, [id, h]);
  }
}

describe('tareas: lectura', () => {
  it.each([['aAdmin', 1], ['aMember', 1], ['aStaff', 1], ['bAdmin', 1], ['outsider', 0]] as const)('%s ve %i', async (who, n) => {
    await chores();
    await as(actors[who], async (s) => {
      const rows = (await s.run('select household_id from public.chores')).rows;
      expect(rows).toHaveLength(n);
      if (who === 'bAdmin') expect(rows[0]?.household_id).toBe(H.b);
    });
  });
  it('anónimo no lee', async () => {
    await as(actors.anon, async (s) => {
      expect((await s.run('select 1 from public.chores')).error).toMatch(/^42501/);
    });
  });
});

describe('tareas: escritura', () => {
  const ins = `insert into public.chores (household_id, title, weekday) values ($1,'Lavar',1)`;
  it.each([['aAdmin', true], ['aMember', true], ['aStaff', false], ['bAdmin', false], ['outsider', false]] as const)(
    '%s crea en A: %s', async (who, ok) => {
      await as(actors[who], async (s) => {
        const r = await s.run(ins, [H.a]);
        if (ok) expect(r.error).toBeNull(); else expect(r.error).toMatch(/^42501/);
      });
    });
  it('responsable de otro hogar se rechaza (llave compuesta)', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`insert into public.chores (household_id, title, weekday, member_id) values ($1,'X',1,$2)`, [H.a, M.bMember])).error).toMatch(/^23503/);
    });
  });
  it('repetición "ninguna" exige semana y semanal no la lleva', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`insert into public.chores (household_id, title, weekday, recurrence) values ($1,'X',1,'none')`, [H.a])).error).toMatch(/^23514/);
      expect((await s.run(`insert into public.chores (household_id, title, weekday, recurrence, week_start) values ($1,'X',1,'weekly','2027-03-01')`, [H.a])).error).toMatch(/^23514/);
      expect((await s.run(`insert into public.chores (household_id, title, weekday, recurrence, week_start) values ($1,'X',1,'none','2027-03-01')`, [H.a])).error).toBeNull();
    });
  });
  it('el personal de apoyo marca hecha una tarea, una vez por semana, y la puede desmarcar', async () => {
    await chores();
    await as(actors.aStaff, async (s) => {
      const q = `insert into public.chore_completions (household_id, chore_id, week_start) values ($1,$2,'2027-03-01')`;
      expect((await s.run(q, [H.a, C.a])).error).toBeNull();
      expect((await s.run(q, [H.a, C.a])).error).toMatch(/^23505/);
      expect((await s.run(`delete from public.chore_completions returning id`)).rows).toHaveLength(1);
    });
  });
  it('no se marca hecha una tarea de otro hogar', async () => {
    await chores();
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`insert into public.chore_completions (household_id, chore_id, week_start) values ($1,$2,'2027-03-01')`, [H.a, C.b])).error).toMatch(/^23503/);
      expect((await s.run(`insert into public.chore_completions (household_id, chore_id, week_start) values ($1,$2,'2027-03-01')`, [H.b, C.b])).error).toMatch(/^42501/);
    });
  });
  it('editar o borrar una tarea ajena o como apoyo no afecta filas', async () => {
    await chores();
    for (const who of ['bAdmin', 'aStaff'] as const) {
      await as(actors[who], async (s) => {
        expect((await s.run(`update public.chores set title = 'X' where id = $1 returning id`, [C.a])).rows).toHaveLength(0);
        expect((await s.run(`delete from public.chores where id = $1 returning id`, [C.a])).rows).toHaveLength(0);
      });
    }
  });
});

describe('retos', () => {
  it.each([['aAdmin', 1], ['aMember', 1], ['aStaff', 0], ['bAdmin', 1], ['outsider', 0]] as const)('%s ve %i', async (who, n) => {
    await challenges();
    await as(actors[who], async (s) => {
      expect((await s.run('select id from public.challenges')).rows).toHaveLength(n);
    });
  });
  it('solo un reto abierto por hogar', async () => {
    await challenges();
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`insert into public.challenges (household_id, title, goal, ends_on) values ($1,'Otro',5,'2027-05-01')`, [H.a])).error).toMatch(/^23505/);
      expect((await s.run(`update public.challenges set closed_at = now() where id = $1`, [R.a])).error).toBeNull();
      expect((await s.run(`insert into public.challenges (household_id, title, goal, ends_on) values ($1,'Otro',5,'2027-05-01')`, [H.a])).error).toBeNull();
    });
  });
  it('un punto por persona y día; integrante de otro hogar se rechaza; apoyo no suma', async () => {
    await challenges();
    const q = `insert into public.challenge_checkins (household_id, challenge_id, member_id, day) values ($1,$2,$3,'2027-03-02')`;
    await as(actors.aMember, async (s) => {
      expect((await s.run(q, [H.a, R.a, M.aMember])).error).toBeNull();
      expect((await s.run(q, [H.a, R.a, M.aMember])).error).toMatch(/^23505/);
      expect((await s.run(q, [H.a, R.a, M.bMember])).error).toMatch(/^23503/);
    });
    await as(actors.aStaff, async (s) => {
      expect((await s.run(q, [H.a, R.a, M.aStaff])).error).toMatch(/^42501/);
    });
  });
  it('solo administración borra un reto', async () => {
    await challenges();
    await as(actors.aMember, async (s) => {
      expect((await s.run(`delete from public.challenges where id = $1 returning id`, [R.a])).rows).toHaveLength(0);
    });
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`delete from public.challenges where id = $1 returning id`, [R.a])).rows).toHaveLength(1);
    });
  });
});
