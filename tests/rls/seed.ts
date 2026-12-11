import { sudo, type Actor } from './helpers';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const U = {
  aAdmin: id(1), aMember: id(2), aStaff: id(3),
  bAdmin: id(11), bMember: id(12), bStaff: id(13),
  outsider: id(21),
} as const;

export const H = { a: id(101), b: id(102) } as const;
export const M = {
  aAdmin: id(201), aMember: id(202), aStaff: id(203), aPending: id(204),
  bAdmin: id(211), bMember: id(212), bStaff: id(213), bPending: id(214),
} as const;

export const actors = {
  aAdmin: { label: 'admin de A', userId: U.aAdmin },
  aMember: { label: 'integrante de A', userId: U.aMember },
  aStaff: { label: 'personal de apoyo de A', userId: U.aStaff },
  bAdmin: { label: 'admin de B', userId: U.bAdmin },
  bMember: { label: 'integrante de B', userId: U.bMember },
  bStaff: { label: 'personal de apoyo de B', userId: U.bStaff },
  outsider: { label: 'persona sin hogar', userId: U.outsider },
  anon: { label: 'anónimo', userId: null },
} satisfies Record<string, Actor>;

export async function seed() {
  await sudo('truncate public.invitations, public.household_members, public.households, auth.users cascade');
  for (const [k, v] of Object.entries(U)) {
    await sudo('insert into auth.users (id, email) values ($1, $2)', [v, `${k.toLowerCase()}@example.com`]);
  }
  await sudo(`insert into public.households (id, name, created_by) values ($1,'Casa A',$2), ($3,'Casa B',$4)`,
    [H.a, U.aAdmin, H.b, U.bAdmin]);
  const rows: [string, string, string | null, string, number][] = [
    [M.aAdmin, H.a, U.aAdmin, 'admin', 1], [M.aMember, H.a, U.aMember, 'member', 2],
    [M.aStaff, H.a, U.aStaff, 'staff', 3], [M.aPending, H.a, null, 'member', 4],
    [M.bAdmin, H.b, U.bAdmin, 'admin', 1], [M.bMember, H.b, U.bMember, 'member', 2],
    [M.bStaff, H.b, U.bStaff, 'staff', 3], [M.bPending, H.b, null, 'member', 4],
  ];
  for (const [mid, hid, uid, role, color] of rows) {
    await sudo(
      `insert into public.household_members (id, household_id, user_id, display_name, role, color_index)
       values ($1,$2,$3,$4,$5,$6)`,
      [mid, hid, uid, `Persona ${mid.slice(-3)}`, role, color],
    );
  }
}
