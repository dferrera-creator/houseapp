import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { as, closePool, sudo } from './helpers';
import { actors, H, M, seed, U } from './seed';

beforeAll(seed);
beforeEach(seed);
afterAll(closePool);

const ids = (rows: Record<string, unknown>[], col = 'id') => rows.map((r) => r[col] as string).sort();
const sorted = (...x: string[]) => [...x].sort();

describe('RLS activado', () => {
  it('toda tabla de public tiene RLS', async () => {
    const rows = await sudo(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity`,
    );
    expect(rows).toEqual([]);
  });
});

describe('lectura: quién ve qué', () => {
  const allA = sorted(M.aAdmin, M.aMember, M.aStaff, M.aPending);
  const allB = sorted(M.bAdmin, M.bMember, M.bStaff, M.bPending);
  const table: [keyof typeof actors, string[], string[]][] = [
    ['aAdmin', [H.a], allA],
    ['aMember', [H.a], allA],
    ['aStaff', [H.a], [M.aStaff]],
    ['bAdmin', [H.b], allB],
    ['bMember', [H.b], allB],
    ['bStaff', [H.b], [M.bStaff]],
    ['outsider', [], []],
  ];
  it.each(table)('%s', async (who, households, members) => {
    await as(actors[who], async (s) => {
      expect(ids((await s.run('select id from public.households')).rows)).toEqual(households);
      expect(ids((await s.run('select id from public.household_members')).rows)).toEqual(members);
    });
  });

  it('anónimo no puede leer ninguna tabla', async () => {
    await as(actors.anon, async (s) => {
      for (const t of ['households', 'household_members', 'invitations']) {
        const r = await s.run(`select * from public.${t}`);
        expect(r.error, t).toMatch(/^42501/);
      }
    });
  });

  it('solo el administrador ve las invitaciones de su hogar', async () => {
    await as(actors.aAdmin, async (s) => {
      await s.run('select public.create_invitation($1)', [M.aPending]);
      expect((await s.run('select id from public.invitations')).rows).toHaveLength(1);
    });
    await sudo(`insert into public.invitations (household_id, member_id, token_hash, created_by)
                values ($1,$2,'h1',$3)`, [H.a, M.aPending, U.aAdmin]);
    for (const who of ['aMember', 'aStaff', 'bAdmin', 'bMember', 'outsider'] as const) {
      await as(actors[who], async (s) => {
        expect((await s.run('select id from public.invitations')).rows, who).toHaveLength(0);
      });
    }
    await as(actors.aAdmin, async (s) => {
      expect((await s.run('select id from public.invitations')).rows).toHaveLength(1);
    });
  });
});

describe('aislamiento entre hogares: nadie escribe en un hogar ajeno', () => {
  const intruders = ['bAdmin', 'bMember', 'bStaff', 'outsider'] as const;

  it.each(intruders)('%s no puede modificar el hogar A', async (who) => {
    await as(actors[who], async (s) => {
      expect((await s.run(`update public.households set name = 'x' where id = $1`, [H.a])).rowCount).toBe(0);
      expect((await s.run(`delete from public.households where id = $1`, [H.a])).rowCount).toBe(0);
      expect((await s.run(
        `update public.household_members set display_name = 'x' where household_id = $1`, [H.a])).rowCount).toBe(0);
      expect((await s.run(`delete from public.household_members where household_id = $1`, [H.a])).rowCount).toBe(0);
      const ins = await s.run(
        `insert into public.household_members (household_id, display_name) values ($1,'intruso')`, [H.a]);
      expect(ins.error).not.toBeNull();
      expect((await s.run('select public.create_invitation($1)', [M.aPending])).error).toMatch(/forbidden/);
      expect((await s.run('select public.set_member_role($1, $2)', [M.aMember, 'staff'])).error).toMatch(/forbidden/);
    });
    expect(await sudo('select id from public.households order by id')).toHaveLength(2);
    expect(await sudo(`select 1 from public.household_members where display_name in ('x','intruso')`)).toHaveLength(0);
  });

  it('el administrador de A no puede insertar integrantes en B', async () => {
    await as(actors.aAdmin, async (s) => {
      const r = await s.run(
        `insert into public.household_members (household_id, display_name) values ($1,'intruso')`, [H.b]);
      expect(r.error).toMatch(/^42501/);
    });
  });

  it('no se puede mover un integrante a otro hogar', async () => {
    await as(actors.aAdmin, async (s) => {
      const r = await s.run(`update public.household_members set household_id = $1 where id = $2`, [H.b, M.aMember]);
      expect(r.error).toMatch(/^42501/);
    });
  });
});

describe('permisos por rol dentro del hogar', () => {
  const roles = [
    ['aAdmin', true], ['aMember', false], ['aStaff', false],
  ] as const;

  it.each(roles)('%s: renombrar el hogar → %s', async (who, allowed) => {
    await as(actors[who], async (s) => {
      expect((await s.run(`update public.households set name = 'Nuevo' where id = $1`, [H.a])).rowCount).toBe(allowed ? 1 : 0);
    });
  });

  it.each(roles)('%s: borrar el hogar → %s', async (who, allowed) => {
    await as(actors[who], async (s) => {
      expect((await s.run(`delete from public.households where id = $1`, [H.a])).rowCount).toBe(allowed ? 1 : 0);
    });
  });

  it.each(roles)('%s: agregar integrante → %s', async (who, allowed) => {
    await as(actors[who], async (s) => {
      const r = await s.run(
        `insert into public.household_members (household_id, display_name, role, color_index)
         values ($1,'Abuela','member',5)`, [H.a]);
      if (allowed) expect(r.error).toBeNull(); else expect(r.error).toMatch(/^42501/);
    });
  });

  it.each(roles)('%s: editar a otro integrante → %s', async (who, allowed) => {
    const target = who === 'aMember' ? M.aStaff : M.aMember;
    await as(actors[who], async (s) => {
      expect((await s.run(`update public.household_members set display_name = 'Otro' where id = $1`, [target])).rowCount)
        .toBe(allowed ? 1 : 0);
    });
  });

  it.each(['aAdmin', 'aMember', 'aStaff'] as const)('%s: puede editar su propio nombre', async (who) => {
    const own = { aAdmin: M.aAdmin, aMember: M.aMember, aStaff: M.aStaff }[who];
    await as(actors[who], async (s) => {
      expect((await s.run(`update public.household_members set display_name = 'Yo' where id = $1`, [own])).rowCount).toBe(1);
    });
  });

  it.each(roles)('%s: quitar a un integrante → %s', async (who, allowed) => {
    await as(actors[who], async (s) => {
      expect((await s.run(`delete from public.household_members where id = $1`, [M.aPending])).rowCount).toBe(allowed ? 1 : 0);
    });
  });

  it('nadie puede cambiar un rol con UPDATE directo ni crear otro administrador', async () => {
    for (const who of ['aAdmin', 'aMember', 'aStaff'] as const) {
      await as(actors[who], async (s) => {
        expect((await s.run(`update public.household_members set role = 'admin' where id = $1`, [M.aMember])).error, who).toMatch(/^42501/);
        expect((await s.run(`update public.household_members set user_id = $1 where id = $2`, [U.outsider, M.aPending])).error, who).toMatch(/^42501/);
      });
    }
    await as(actors.aAdmin, async (s) => {
      const r = await s.run(
        `insert into public.household_members (household_id, display_name, role) values ($1,'Otro admin','admin')`, [H.a]);
      expect(r.error).toMatch(/^42501/);
    });
  });

  it('el administrador no puede ser borrado ni degradado', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run(`delete from public.household_members where id = $1`, [M.aAdmin])).rowCount).toBe(0);
      expect((await s.run('select public.set_member_role($1,$2)', [M.aAdmin, 'staff'])).error).toMatch(/admin_role_is_not_assignable/);
    });
  });

  it('set_member_role: solo el administrador, y nunca hacia admin', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run('select public.set_member_role($1,$2)', [M.aMember, 'staff'])).error).toBeNull();
      expect((await s.run('select public.set_member_role($1,$2)', [M.aMember, 'admin'])).error).toMatch(/admin_role_is_not_assignable/);
    });
    for (const who of ['aMember', 'aStaff'] as const) {
      await as(actors[who], async (s) => {
        expect((await s.run('select public.set_member_role($1,$2)', [M.aPending, 'staff'])).error, who).toMatch(/forbidden/);
      });
    }
  });

  it('hay un solo administrador por hogar', async () => {
    await expect(
      sudo(`insert into public.household_members (household_id, display_name, role, color_index) values ($1,'Dos','admin',6)`, [H.a]),
    ).rejects.toThrow(/household_members_one_admin/);
  });
});

describe('crear hogar', () => {
  it('requiere sesión', async () => {
    await as(actors.anon, async (s) => {
      expect((await s.run(`select public.create_household('Casa','Ana')`)).error).toMatch(/^42501/);
    });
  });

  it('la persona queda como administradora y solo ve su hogar', async () => {
    await as(actors.outsider, async (s) => {
      const r = await s.run(`select public.create_household('Casa Nueva','Ana') as id`);
      expect(r.error).toBeNull();
      const id = r.rows[0]!.id as string;
      expect(ids((await s.run('select id from public.households')).rows)).toEqual([id]);
      const m = await s.run('select role, user_id from public.household_members');
      expect(m.rows).toEqual([{ role: 'admin', user_id: U.outsider }]);
    });
  });

  it('rechaza nombres vacíos', async () => {
    await as(actors.outsider, async (s) => {
      expect((await s.run(`select public.create_household('   ','Ana')`)).error).toMatch(/^23514/);
    });
  });
});

describe('invitaciones', () => {
  /** Crea una invitación persistente (fuera de la transacción de prueba) y devuelve el token. */
  async function createPersisted(email: string | null = null): Promise<string> {
    const { getPool } = await import('./helpers');
    const c = await getPool().connect();
    try {
      await c.query('begin');
      await c.query('set local role authenticated');
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: U.aAdmin })]);
      const r = await c.query('select public.create_invitation($1,$2) as t', [M.aPending, email]);
      await c.query('commit');
      return r.rows[0].t as string;
    } finally {
      c.release();
    }
  }

  it('el token no se guarda en claro', async () => {
    const token = await createPersisted();
    const rows = await sudo(`select token_hash from public.invitations`);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.token_hash).not.toBe(token);
    expect(JSON.stringify(rows)).not.toContain(token);
    expect(token.length).toBeGreaterThanOrEqual(64);
  });

  it('solo el administrador del hogar puede invitar', async () => {
    for (const who of ['aMember', 'aStaff', 'bAdmin', 'outsider'] as const) {
      await as(actors[who], async (s) => {
        expect((await s.run('select public.create_invitation($1)', [M.aPending])).error, who).toMatch(/forbidden/);
      });
    }
    await as(actors.anon, async (s) => {
      expect((await s.run('select public.create_invitation($1)', [M.aPending])).error).toMatch(/^42501/);
    });
  });

  it('no se invita a un integrante que ya tiene cuenta', async () => {
    await as(actors.aAdmin, async (s) => {
      expect((await s.run('select public.create_invitation($1)', [M.aMember])).error).toMatch(/member_already_has_account/);
    });
  });

  it('aceptar: la persona queda como integrante con el rol del registro y ve el hogar', async () => {
    const token = await createPersisted();
    await as(actors.outsider, async (s) => {
      expect((await s.run('select public.accept_invitation($1) as h', [token])).rows[0]!.h).toBe(H.a);
      expect(ids((await s.run('select id from public.households')).rows)).toEqual([H.a]);
      expect((await s.run('select role from public.household_members where user_id = $1', [U.outsider])).rows)
        .toEqual([{ role: 'member' }]);
    });
  });

  it('aceptar no da acceso a otros hogares', async () => {
    const token = await createPersisted();
    const { getPool } = await import('./helpers');
    const c = await getPool().connect();
    try {
      await c.query('begin');
      await c.query('set local role authenticated');
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: U.outsider })]);
      await c.query('select public.accept_invitation($1)', [token]);
      const h = await c.query('select id from public.households');
      const m = await c.query('select household_id from public.household_members');
      expect(h.rows.map((r) => r.id)).toEqual([H.a]);
      expect(m.rows.every((r) => r.household_id === H.a)).toBe(true);
      await c.query('rollback');
    } finally {
      c.release();
    }
  });

  it('un token solo sirve una vez', async () => {
    const token = await createPersisted();
    const { getPool } = await import('./helpers');
    const c = await getPool().connect();
    try {
      await c.query('begin');
      await c.query('set local role authenticated');
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: U.outsider })]);
      await c.query('select public.accept_invitation($1)', [token]);
      await c.query('commit');
    } finally {
      c.release();
    }
    await as(actors.bAdmin, async (s) => {
      expect((await s.run('select public.accept_invitation($1)', [token])).error).toMatch(/invitation_invalid/);
    });
  });

  it('rechaza tokens inventados, caducados y revocados', async () => {
    await as(actors.outsider, async (s) => {
      expect((await s.run(`select public.accept_invitation('no-existe')`)).error).toMatch(/invitation_invalid/);
    });
    const expired = await createPersisted();
    await sudo(`update public.invitations set expires_at = now() - interval '1 minute'`);
    await as(actors.outsider, async (s) => {
      expect((await s.run('select public.accept_invitation($1)', [expired])).error).toMatch(/invitation_invalid/);
    });
    await sudo('delete from public.invitations');
    const revoked = await createPersisted();
    await sudo(`update public.invitations set revoked_at = now()`);
    await as(actors.outsider, async (s) => {
      expect((await s.run('select public.accept_invitation($1)', [revoked])).error).toMatch(/invitation_invalid/);
    });
  });

  it('una nueva invitación revoca la anterior', async () => {
    const first = await createPersisted();
    const second = await createPersisted();
    await as(actors.outsider, async (s) => {
      expect((await s.run('select public.accept_invitation($1)', [first])).error).toMatch(/invitation_invalid/);
      expect((await s.run('select public.accept_invitation($1)', [second])).error).toBeNull();
    });
  });

  it('con correo indicado, solo esa cuenta puede aceptar', async () => {
    const token = await createPersisted('outsider@example.com');
    await as(actors.bMember, async (s) => {
      expect((await s.run('select public.accept_invitation($1)', [token])).error).toMatch(/invitation_email_mismatch/);
    });
    await as(actors.outsider, async (s) => {
      expect((await s.run('select public.accept_invitation($1)', [token])).error).toBeNull();
    });
  });

  it('quien ya es del hogar no puede aceptar otra vez', async () => {
    const token = await createPersisted();
    await as(actors.aMember, async (s) => {
      expect((await s.run('select public.accept_invitation($1)', [token])).error).toMatch(/already_member/);
    });
  });

  it('sin sesión no se puede aceptar, pero sí ver a qué hogar invitan', async () => {
    const token = await createPersisted();
    await as(actors.anon, async (s) => {
      expect((await s.run('select public.accept_invitation($1)', [token])).error).toMatch(/^42501/);
      const p = await s.run('select * from public.get_invitation_preview($1)', [token]);
      expect(p.rows).toEqual([{ household_name: 'Casa A', member_name: expect.any(String) }]);
      expect((await s.run(`select * from public.get_invitation_preview('falso')`)).rows).toEqual([]);
    });
  });

  it('el administrador puede revocar; otros no', async () => {
    await createPersisted();
    const [inv] = await sudo<{ id: string }>('select id from public.invitations');
    await as(actors.aMember, async (s) => {
      expect((await s.run('select public.revoke_invitation($1)', [inv!.id])).error).toMatch(/forbidden/);
    });
    await as(actors.bAdmin, async (s) => {
      expect((await s.run('select public.revoke_invitation($1)', [inv!.id])).error).toMatch(/forbidden/);
    });
    await as(actors.aAdmin, async (s) => {
      expect((await s.run('select public.revoke_invitation($1)', [inv!.id])).error).toBeNull();
    });
  });
});
