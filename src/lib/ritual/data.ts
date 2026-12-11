import type { DbClient as SupabaseClient } from '@/lib/db/client';
import { addDays, todayInTz, ymdToString, zonedTimeToUtc } from '@/lib/onboarding/time';
import { mondayOf, planTargetWeek, type YMD } from '@/lib/ritual/week';

export type Item = {
  id: string;
  name: string;
  quantity: string | null;
  category: string;
  store: 'tianguis' | 'super';
  checked: boolean;
  recurring: boolean;
};

/**
 * Lista de la semana en curso: la más reciente que ya empezó. Si no hay ninguna y la persona
 * puede escribir, abre la de esta semana (lunes). El personal de apoyo solo lee.
 */
export async function currentList(supabase: SupabaseClient, householdId: string, tz: string, canEdit: boolean) {
  const today = todayInTz(new Date(), tz);
  const { data: list } = await supabase
    .from('shopping_lists')
    .select('id, week_start')
    .eq('household_id', householdId)
    .lte('week_start', ymdToString(today))
    .order('week_start', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (list) return list as { id: string; week_start: string };
  if (!canEdit) return null;
  const week = ymdToString(mondayOf(today));
  const { data: id } = await supabase.rpc('open_week', { p_week_start: week });
  return id ? { id: id as string, week_start: week } : null;
}

/** Lista de la semana que se planea (siguiente lunes); la crea con lo pendiente de la anterior. */
export async function planList(supabase: SupabaseClient, tz: string) {
  const today = todayInTz(new Date(), tz);
  const target: YMD = planTargetWeek(today);
  const week = ymdToString(target);
  const { data: id } = await supabase.rpc('open_week', { p_week_start: week });
  return id ? { id: id as string, week_start: week } : null;
}

export async function itemsOf(supabase: SupabaseClient, listId: string): Promise<Item[]> {
  const { data } = await supabase
    .from('shopping_items')
    .select('id, name, quantity, category, store, checked, recurring')
    .eq('list_id', listId)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });
  return (data ?? []) as Item[];
}

import { eventsForWeek, weekRangeUtc, type EventRow } from '@/lib/ritual/week';

/** Eventos de una semana (7 días desde `start`), con los semanales ya repetidos. */
export async function loadWeekEvents(supabase: SupabaseClient, householdId: string, start: YMD, tz: string) {
  const { from, to } = weekRangeUtc(start, tz);
  const cols = 'id, title, starts_at, ends_at, all_day, member_id, recurrence';
  const [inRange, weekly] = await Promise.all([
    supabase.from('events').select(cols).eq('household_id', householdId).gte('starts_at', from).lt('starts_at', to),
    supabase.from('events').select(cols).eq('household_id', householdId).eq('recurrence', 'weekly').lt('starts_at', to),
  ]);
  const byId = new Map<string, EventRow>();
  for (const e of [...(inRange.data ?? []), ...(weekly.data ?? [])] as EventRow[]) byId.set(e.id, e);
  return eventsForWeek([...byId.values()], start, tz);
}

/** Semanas (lunes) con al menos un plan enviado; el hogar completo puede verlas. */
export async function sentWeeks(supabase: SupabaseClient, householdId: string): Promise<string[]> {
  const { data } = await supabase
    .from('plan_sends')
    .select('week_start')
    .eq('household_id', householdId)
    .order('week_start', { ascending: false })
    .limit(60);
  return [...new Set((data ?? []).map((r) => r.week_start as string))];
}

/** Eventos de varias semanas seguidas (para la vista de mes), con los semanales ya repetidos. */
export async function loadRangeEvents(supabase: SupabaseClient, householdId: string, start: YMD, weeks: number, tz: string) {
  const from = weekRangeUtc(start, tz).from;
  const last = addDays(start, 7 * weeks);
  const to = zonedTimeToUtc(last, 0, 0, tz).toISOString();
  const cols = 'id, title, starts_at, ends_at, all_day, member_id, recurrence';
  const [inRange, weekly] = await Promise.all([
    supabase.from('events').select(cols).eq('household_id', householdId).gte('starts_at', from).lt('starts_at', to),
    supabase.from('events').select(cols).eq('household_id', householdId).eq('recurrence', 'weekly').lt('starts_at', to),
  ]);
  const byId = new Map<string, EventRow>();
  for (const e of [...(inRange.data ?? []), ...(weekly.data ?? [])] as EventRow[]) byId.set(e.id, e);
  const all = [...byId.values()];
  return Array.from({ length: weeks }, (_, i) => eventsForWeek(all, addDays(start, 7 * i), tz)).flat();
}
