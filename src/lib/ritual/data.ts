import type { SupabaseClient } from '@supabase/supabase-js';
import { todayInTz, ymdToString } from '@/lib/onboarding/time';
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
