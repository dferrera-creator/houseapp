import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { as, closePool, sudo } from './helpers';
import { actors, U, seed } from './seed';

beforeEach(seed);
afterAll(closePool);

describe('notificaciones leídas', () => {
  it('cada persona marca y lee solo lo suyo', async () => {
    await sudo(`insert into public.notification_reads (user_id, key) values ($1, 'bill:1:2027-05-01')`, [U.bAdmin]);
    await as(actors.aAdmin, async (s) => {
      // Marca a su nombre: la clave sola basta, el dueño lo pone la base.
      expect((await s.run(`insert into public.notification_reads (key) values ('bill:1:2027-05-01')`)).error).toBeNull();
      const rows = (await s.run('select user_id from public.notification_reads')).rows;
      expect(rows).toHaveLength(1);
      expect(rows[0]?.user_id).toBe(U.aAdmin);
    });
    await as(actors.aMember, async (s) => {
      expect((await s.run('select 1 from public.notification_reads')).rows).toHaveLength(0);
    });
  });

  it('no se puede marcar a nombre de otra persona', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`insert into public.notification_reads (user_id, key) values ($1, 'x')`, [U.bAdmin])).error).toBeTruthy();
    });
  });

  it('no se puede borrar lo leído por otra persona', async () => {
    await sudo(`insert into public.notification_reads (user_id, key) values ($1, 'k')`, [U.bAdmin]);
    await as(actors.aAdmin, async (s) => {
      await s.run(`delete from public.notification_reads where key = 'k'`);
    });
    expect((await sudo('select 1 from public.notification_reads'))).toHaveLength(1);
  });

  it('el anónimo no accede', async () => {
    await as(actors.anon, async (s) => {
      expect((await s.run('select 1 from public.notification_reads')).error).toMatch(/^42501/);
    });
  });
});
