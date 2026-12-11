import type { DbClient } from '@/lib/db/client';
import { choresForWeek, type Chore } from './week';

/** Tareas de la semana con su estado (hecha o pendiente). */
export async function loadWeekChores(db: DbClient, householdId: string, weekStart: string) {
  const { data: chores } = await db
    .from('chores')
    .select('id, title, member_id, recurrence, weekday, week_start, active')
    .eq('household_id', householdId);
  const { data: done } = await db
    .from('chore_completions')
    .select('chore_id')
    .eq('household_id', householdId)
    .eq('week_start', weekStart);
  return choresForWeek((chores ?? []) as Chore[], (done ?? []).map((d) => d.chore_id as string), weekStart);
}
