import type { DbClient } from '@/lib/db/client';
import { addDays, parseYmd, ymdToString } from '@/lib/onboarding/time';
import { dueInWeek, type Bill } from './due';

/** Vencimientos pendientes de la semana (solo nombre y fecha, sin montos) para el plan. */
export async function loadWeekBills(db: DbClient, householdId: string, weekStart: string) {
  const { data: bills } = await db
    .from('recurring_bills')
    .select('id, name, amount_cents, frequency, due_day, due_month, remind_days, active')
    .eq('household_id', householdId);
  const end = ymdToString(addDays(parseYmd(weekStart), 6));
  const { data: paid } = await db
    .from('bill_payments')
    .select('bill_id, due_date')
    .eq('household_id', householdId)
    .gte('due_date', weekStart)
    .lte('due_date', end);
  return dueInWeek((bills ?? []) as Bill[], (paid ?? []) as { bill_id: string; due_date: string }[], weekStart);
}
