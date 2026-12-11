import { redirect } from 'next/navigation';
import { createClient } from '@/lib/db/server';

export type Role = 'admin' | 'member' | 'staff';
export type Member = {
  id: string;
  display_name: string;
  role: Role;
  color_index: number | null;
  user_id: string | null;
  birth_year: number | null;
};
export type PendingInvitation = { member_id: string; expires_at: string };

/** Primer color (1-6) que ningún integrante usa todavía. */
export function nextFreeColor(members: Pick<Member, 'color_index'>[]): number | null {
  const used = new Set(members.map((m) => m.color_index));
  for (let i = 1; i <= 6; i++) if (!used.has(i)) return i;
  return null;
}

/** Hogar de la persona con sesión. V1: un hogar por persona; si hay varios, el más antiguo. */
export async function getMyHousehold() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/entrar');

  const { data: mine } = await supabase
    .from('household_members')
    .select('id, role, display_name, household_id, created_at, households(id, name, timezone)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!mine) return { user, household: null as null };

  const household = mine.households as unknown as { id: string; name: string; timezone: string };
  const { data: members } = await supabase
    .from('household_members')
    .select('id, display_name, role, color_index, user_id, birth_year')
    .eq('household_id', household.id)
    .order('created_at', { ascending: true });

  // Solo administración e integrantes ven las respuestas; el personal de apoyo no necesita saberlo.
  let onboarded: boolean | null = null;
  if (mine.role !== 'staff') {
    const { data: answers } = await supabase
      .from('onboarding_answers')
      .select('household_id')
      .eq('household_id', household.id)
      .maybeSingle();
    onboarded = Boolean(answers);
  }

  let pending: PendingInvitation[] = [];
  if (mine.role === 'admin') {
    const { data } = await supabase
      .from('invitations')
      .select('member_id, expires_at')
      .eq('household_id', household.id)
      .is('accepted_at', null)
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString());
    pending = (data ?? []) as PendingInvitation[];
  }

  return {
    user,
    household: {
      ...household,
      myMemberId: mine.id,
      myRole: mine.role as Role,
      onboarded,
      members: (members ?? []) as Member[],
      pending,
    },
  };
}
