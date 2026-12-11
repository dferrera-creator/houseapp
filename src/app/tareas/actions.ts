'use server';

import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { createClient } from '@/lib/db/server';
import { getMyHousehold } from '@/lib/household';
import { todayInTz, ymdToString } from '@/lib/onboarding/time';

export type TareaState = { error?: string; ok?: boolean };

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const uuid = z.string().uuid();

const schema = z.object({
  title: z.string().trim().min(1).max(100),
  weekday: z.coerce.number().int().min(0).max(6),
  member: uuid.or(z.literal('')),
  weekly: z.boolean(),
  week: ymd,
});

function refresh() {
  revalidatePath('/tareas');
  revalidatePath('/plan');
}

/** Crea (choreId = null) o edita una tarea. */
export async function guardarTarea(choreId: string | null, _prev: TareaState, formData: FormData): Promise<TareaState> {
  const t = await getTranslations('chores.errors');
  const parsed = schema.safeParse({
    title: formData.get('title'),
    weekday: formData.get('weekday'),
    member: String(formData.get('member') ?? ''),
    weekly: formData.get('weekly') === 'on',
    week: formData.get('week'),
  });
  if (!parsed.success) return { error: parsed.error.issues.some((i) => i.path[0] === 'title') ? t('title') : t('day') };
  const v = parsed.data;
  const { household } = await getMyHousehold();
  if (!household) return { error: t('generic') };
  if (household.myRole === 'staff') return { error: t('forbidden') };
  const row = {
    title: v.title,
    weekday: v.weekday,
    member_id: v.member === '' ? null : v.member,
    recurrence: v.weekly ? 'weekly' : 'none',
    week_start: v.weekly ? null : v.week,
  };
  const supabase = await createClient();
  if (choreId === null) {
    const { error } = await supabase.from('chores').insert({ ...row, household_id: household.id });
    if (error) return { error: error.code === '42501' ? t('forbidden') : t('generic') };
  } else {
    const { data, error } = await supabase.from('chores').update(row).eq('id', choreId).select('id');
    if (error || !data || data.length === 0) return { error: error?.code === '42501' ? t('forbidden') : t('generic') };
  }
  refresh();
  return { ok: true };
}

export async function quitarTarea(choreId: string): Promise<void> {
  if (!uuid.safeParse(choreId).success) return;
  const supabase = await createClient();
  await supabase.from('chores').delete().eq('id', choreId);
  refresh();
}

export async function marcarTarea(choreId: string, week: string): Promise<void> {
  if (!uuid.safeParse(choreId).success || !ymd.safeParse(week).success) return;
  const { household } = await getMyHousehold();
  if (!household) return;
  const supabase = await createClient();
  await supabase.from('chore_completions').insert({ household_id: household.id, chore_id: choreId, week_start: week });
  refresh();
}

export async function desmarcarTarea(choreId: string, week: string): Promise<void> {
  if (!uuid.safeParse(choreId).success || !ymd.safeParse(week).success) return;
  const supabase = await createClient();
  await supabase.from('chore_completions').delete().eq('chore_id', choreId).eq('week_start', week);
  refresh();
}

/* ---------- Retos ---------- */

const retoSchema = z.object({
  title: z.string().trim().min(1).max(80),
  goal: z.coerce.number().int().min(1).max(200),
  ends: ymd,
});

export async function crearReto(_prev: TareaState, formData: FormData): Promise<TareaState> {
  const t = await getTranslations('chores.challenge.errors');
  const parsed = retoSchema.safeParse({ title: formData.get('title'), goal: formData.get('goal'), ends: formData.get('ends') });
  if (!parsed.success) {
    const f = String(parsed.error.issues[0]?.path[0]);
    return { error: f === 'title' ? t('title') : f === 'goal' ? t('goal') : t('ends') };
  }
  const { household } = await getMyHousehold();
  if (!household) return { error: t('generic') };
  if (household.myRole === 'staff') return { error: t('forbidden') };
  if (parsed.data.ends < ymdToString(todayInTz(new Date(), household.timezone))) return { error: t('ends') };
  const supabase = await createClient();
  const { error } = await supabase.from('challenges').insert({
    household_id: household.id, title: parsed.data.title, goal: parsed.data.goal, ends_on: parsed.data.ends,
  });
  if (error) return { error: error.code === '23505' ? t('open') : error.code === '42501' ? t('forbidden') : t('generic') };
  refresh();
  return { ok: true };
}

/** Suma el punto de hoy de la persona que llama (uno por día). */
export async function sumarReto(challengeId: string): Promise<void> {
  if (!uuid.safeParse(challengeId).success) return;
  const { household, user } = await getMyHousehold();
  if (!household || household.myRole === 'staff') return;
  const me = household.members.find((m) => m.user_id === user.id);
  if (!me) return;
  const today = ymdToString(todayInTz(new Date(), household.timezone));
  const supabase = await createClient();
  const { data: ch } = await supabase.from('challenges').select('id, ends_on, closed_at').eq('id', challengeId).maybeSingle();
  if (!ch || ch.closed_at || ch.ends_on < today) return;
  await supabase.from('challenge_checkins').insert({ household_id: household.id, challenge_id: challengeId, member_id: me.id, day: today });
  refresh();
}

export async function cerrarReto(challengeId: string): Promise<void> {
  if (!uuid.safeParse(challengeId).success) return;
  const supabase = await createClient();
  await supabase.from('challenges').update({ closed_at: new Date().toISOString() }).eq('id', challengeId);
  refresh();
}
