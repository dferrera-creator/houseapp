import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { as, closePool, sudo } from './helpers';
import { actors, H, seed } from './seed';

beforeEach(seed);
afterAll(closePool);

/** Dentro de la transacción de `as`, vuelve a superusuario para inspeccionar (todo se revierte al final). */
async function inspect(s: { run: (q: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> }, q: string) {
  await s.run('reset role');
  return (await s.run(q)).rows;
}

const hash = (c: string) => c.repeat(64);
const TOKEN_A = hash('a');
const TOKEN_B = hash('b');

async function linkFor(h: string, token: string, kids = false) {
  await sudo(
    `insert into public.share_links (household_id, token_hash, token_enc, show_kids) values ($1,$2,'enc',$3)`,
    [h, token, kids],
  );
}
async function publicPlan(h: string, full: object, scrubbed: object | null) {
  await sudo(`update public.plan_sends set snapshot = $2::jsonb, snapshot_public = $3::jsonb where household_id = $1`, [
    h, JSON.stringify(full), scrubbed ? JSON.stringify(scrubbed) : null,
  ]);
}

describe('enlaces y preferencias: lectura directa', () => {
  const table: [keyof typeof actors, number, number][] = [
    ['aAdmin', 1, 1],
    ['aMember', 0, 0],
    ['aStaff', 0, 0],
    ['bAdmin', 0, 0],
    ['outsider', 0, 0],
  ];
  it.each(table)('%s', async (who, links, settings) => {
    await linkFor(H.a, TOKEN_A);
    await sudo(`insert into public.notification_settings (household_id) values ($1)`, [H.a]);
    await as(actors[who], async (s) => {
      expect((await s.run('select id from public.share_links')).rows).toHaveLength(links);
      expect((await s.run('select household_id from public.notification_settings')).rows).toHaveLength(settings);
    });
  });

  it('anónimo no puede leer ni la tabla de enlaces ni la de preferencias', async () => {
    await as(actors.anon, async (s) => {
      expect((await s.run('select 1 from public.share_links')).error).toMatch(/^42501/);
      expect((await s.run('select 1 from public.notification_settings')).error).toMatch(/^42501/);
    });
  });

  it('nadie con sesión escribe directo en enlaces, preferencias ni bitácora', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`insert into public.share_links (household_id, token_hash, token_enc) values ($1,$2,'x')`, [H.a, TOKEN_A])).error).toMatch(/^42501/);
      expect((await s.run(`insert into public.notification_settings (household_id) values ($1)`, [H.a])).error).toMatch(/^42501/);
      expect((await s.run(`select 1 from public.notification_log`)).error).toMatch(/^42501/);
    });
  });
});

describe('crear, desactivar y ajustar el enlace', () => {
  it('el administrador crea el enlace; el integrante y el personal de apoyo no', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`select public.create_share_link($1,'enc')`, [TOKEN_A])).error).toBeNull();
      expect((await s.run('select household_id from public.share_links')).rows).toEqual([{ household_id: H.a }]);
    });
    for (const who of ['aMember', 'aStaff', 'outsider'] as const) {
      await as(actors[who], async (s) => {
        expect((await s.run(`select public.create_share_link($1,'enc')`, [TOKEN_B])).error).toMatch(/^42501/);
        expect((await s.run(`select public.revoke_share_link()`)).error).toMatch(/^42501/);
        expect((await s.run(`select public.set_share_link_kids(true)`)).error).toMatch(/^42501/);
      });
    }
    await as(actors.anon, async (s) => {
      expect((await s.run(`select public.create_share_link($1,'enc')`, [TOKEN_B])).error).toMatch(/^42501/);
    });
  });

  it('crear uno nuevo revoca el anterior y conserva la opción de nombres', async () => {
    await linkFor(H.a, TOKEN_A, true);
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`select public.create_share_link($1,'enc2')`, [TOKEN_B])).error).toBeNull();
      const rows = (await s.run('select token_hash, show_kids, revoked_at from public.share_links order by created_at')).rows;
      expect(rows).toHaveLength(2);
      expect(rows.filter((r) => r.revoked_at === null)).toEqual([
        { token_hash: TOKEN_B, show_kids: true, revoked_at: null },
      ]);
    });
  });

  it('un token mal formado se rechaza', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`select public.create_share_link('corto','enc')`)).error).toMatch(/^22023/);
    });
  });

  it('solo hay un enlace activo por hogar', async () => {
    await linkFor(H.a, TOKEN_A);
    await expect(linkFor(H.a, TOKEN_B)).rejects.toThrow(/share_links_one_active_idx/);
  });

  it('desactivar y cambiar nombres solo afecta al hogar del administrador', async () => {
    await linkFor(H.a, TOKEN_A);
    await linkFor(H.b, TOKEN_B);
    await as(actors.aAdmin, async (s) => {
      await s.run(`select public.set_share_link_kids(true)`);
      await s.run(`select public.revoke_share_link()`);
      const rows = await inspect(s, `select household_id, show_kids, revoked_at is not null as revoked from public.share_links order by household_id`);
      expect(rows).toEqual([
        { household_id: H.a, show_kids: true, revoked: true },
        { household_id: H.b, show_kids: false, revoked: false },
      ]);
    });
  });
});

describe('get_shared_plan (lectura pública)', () => {
  const full = { events: [{ title: 'Dentista de Mateo' }] };
  const scrubbed = { events: [{ title: 'Dentista de un peque' }] };

  it.each(['anon', 'outsider', 'bAdmin'] as const)('%s ve la versión sin nombres de menores', async (who) => {
    await linkFor(H.a, TOKEN_A, false);
    await publicPlan(H.a, full, scrubbed);
    await as(actors[who], async (s) => {
      const r = await s.run(`select public.get_shared_plan($1) as r`, [TOKEN_A]);
      expect(r.error).toBeNull();
      const out = r.rows[0]!.r as { household: string; plan: unknown; show_kids: boolean };
      expect(out.household).toBe('Casa A');
      expect(out.plan).toEqual(scrubbed);
      expect(JSON.stringify(out)).not.toContain('Mateo');
    });
  });

  it('con nombres activados muestra la versión completa', async () => {
    await linkFor(H.a, TOKEN_A, true);
    await publicPlan(H.a, full, scrubbed);
    await as(actors.anon, async (s) => {
      const r = await s.run(`select public.get_shared_plan($1) as r`, [TOKEN_A]);
      expect((r.rows[0]!.r as { plan: unknown }).plan).toEqual(full);
    });
  });

  it('si no hay versión pública no filtra la completa', async () => {
    await linkFor(H.a, TOKEN_A, false);
    await publicPlan(H.a, full, null);
    await as(actors.anon, async (s) => {
      const r = await s.run(`select public.get_shared_plan($1) as r`, [TOKEN_A]);
      expect((r.rows[0]!.r as { plan: unknown }).plan).toBeNull();
      expect(JSON.stringify(r.rows[0]!.r)).not.toContain('Mateo');
    });
  });

  it('un token ajeno, desconocido, malformado o revocado no devuelve nada', async () => {
    await linkFor(H.a, TOKEN_A);
    await sudo(`update public.share_links set revoked_at = now()`);
    await as(actors.anon, async (s) => {
      for (const t of [TOKEN_A, TOKEN_B, 'x', "' or 1=1 --"]) {
        const r = await s.run(`select public.get_shared_plan($1) as r`, [t]);
        expect(r.rows[0]?.r ?? null).toBeNull();
      }
    });
  });

  it('el token de un hogar nunca muestra el plan de otro', async () => {
    await linkFor(H.a, TOKEN_A);
    await publicPlan(H.b, { x: 'secreto de B' }, { x: 'secreto de B' });
    await publicPlan(H.a, full, scrubbed);
    await as(actors.anon, async (s) => {
      const r = await s.run(`select public.get_shared_plan($1) as r`, [TOKEN_A]);
      expect(JSON.stringify(r.rows[0]!.r)).not.toContain('secreto de B');
    });
  });

  it('registra la apertura sin guardar el token', async () => {
    await linkFor(H.a, TOKEN_A);
    await as(actors.anon, async (s) => {
      await s.run(`select public.get_shared_plan($1)`, [TOKEN_A]);
      const ev = await inspect(s, `select household_id, props::text as props from public.product_events where name = 'share_link_opened'`);
      expect(ev).toHaveLength(1);
      expect(ev[0]!.props).not.toContain(TOKEN_A);
    });
  });
});

describe('preferencias de avisos', () => {
  it('solo el administrador las cambia', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`select public.set_notification_settings(true,false)`)).error).toBeNull();
      expect((await s.run(`select auto_send, monday_summary from public.notification_settings`)).rows).toEqual([
        { auto_send: true, monday_summary: false },
      ]);
    });
    for (const who of ['aMember', 'aStaff', 'outsider', 'anon'] as const) {
      await as(actors[who], async (s) => {
        expect((await s.run(`select public.set_notification_settings(true,true)`)).error).toMatch(/^(42501|28000)/);
      });
    }
  });

  it('el administrador de B no toca las preferencias de A', async () => {
    await as(actors.bAdmin, async (s) => {
      await s.run(`select public.set_notification_settings(true,true)`);
      expect(await inspect(s, `select household_id from public.notification_settings`)).toEqual([{ household_id: H.b }]);
    });
  });
});

describe('funciones del servicio', () => {
  const snap = JSON.stringify({ items: [] });

  it.each(['aAdmin', 'aMember', 'outsider', 'anon'] as const)('%s no puede usarlas', async (who) => {
    await as(actors[who], async (s) => {
      expect((await s.run(`select public.service_plan_recipients($1)`, [H.a])).error).toMatch(/^42501/);
      expect((await s.run(`select public.service_record_plan_send($1,'2027-02-01',$2::jsonb,null,true)`, [H.a, snap])).error).toMatch(/^42501/);
    });
  });

  it('el servicio sí: guarda un envío automático y lista a quién', async () => {
    await as(actors.service, async (s) => {
      const r = await s.run(`select public.service_record_plan_send($1,'2027-02-01',$2::jsonb,null,true) as r`, [H.a, snap]);
      expect(r.error).toBeNull();
      expect((r.rows[0]!.r as unknown[]).length).toBeGreaterThan(0);
      expect(await inspect(s, `select auto, sent_by from public.plan_sends where week_start = '2027-02-01'`)).toEqual([
        { auto: true, sent_by: null },
      ]);
    });
  });

  it('la bitácora no admite el mismo aviso dos veces', async () => {
    await as(actors.service, async (s) => {
      const ins = `insert into public.notification_log (household_id, kind, week_start) values ($1,'monday_summary','2027-02-01')`;
      expect((await s.run(ins, [H.a])).error).toBeNull();
      expect((await s.run(ins, [H.a])).error).toMatch(/^23505/);
    });
  });
});
