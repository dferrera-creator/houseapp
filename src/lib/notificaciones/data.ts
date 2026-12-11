import type { DbClient } from '@/lib/db/client';
import { upcoming, type Bill } from '@/lib/finanzas/due';
import { upcomingCare, type PetRecord } from '@/lib/mascotas/care';
import { addDays, todayInTz, ymdToString } from '@/lib/onboarding/time';
import { monthBounds, monthKey, type Category, type Tx } from '@/lib/presupuesto/summary';
import { loadRangeEvents } from '@/lib/ritual/data';
import { mondayOf } from '@/lib/ritual/week';
import { loadWeekChores } from '@/lib/tareas/data';
import { buildNotices, type Notice } from './build';

export type NoticeView = Notice & { read: boolean };

/** Avisos del hogar para hoy, con lo ya leído por esta persona. El personal de apoyo no ve finanzas. */
export async function loadNotices(db: DbClient, household: { id: string; timezone: string }, role: 'admin' | 'member' | 'staff', now = new Date()): Promise<NoticeView[]> {
  const tz = household.timezone;
  const today = todayInTz(now, tz);
  const todayStr = ymdToString(today);
  const tomorrowStr = ymdToString(addDays(today, 1));
  const money = role !== 'staff';
  const month = monthKey(today.y, today.m);
  const { from, to } = monthBounds(today.y, today.m);

  const [billsRes, paidRes, petsRes, recsRes, chores, events, txRes, budRes] = await Promise.all([
    money ? db.from('recurring_bills').select('id, name, amount_cents, frequency, due_day, due_month, remind_days, active').eq('household_id', household.id) : null,
    money
      ? db.from('bill_payments').select('bill_id, due_date').eq('household_id', household.id).gte('due_date', ymdToString(addDays(today, -31))).lte('due_date', ymdToString(addDays(today, 8)))
      : null,
    db.from('pets').select('id, name').eq('household_id', household.id),
    db.from('pet_records').select('id, pet_id, kind, title, done_on, next_due, weight_grams, cost_cents, notes').eq('household_id', household.id),
    loadWeekChores(db, household.id, ymdToString(mondayOf(today))),
    loadRangeEvents(db, household.id, mondayOf(today), 2, tz),
    money ? db.from('transactions').select('id, kind, amount_cents, category, occurred_on, note').eq('household_id', household.id).eq('kind', 'expense').gte('occurred_on', from).lte('occurred_on', to) : null,
    money ? db.from('budgets').select('category, limit_cents').eq('household_id', household.id) : null,
  ]);

  const petName = new Map(((petsRes.data ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));
  const care = upcomingCare((recsRes.data ?? []) as PetRecord[], todayStr)
    .filter((c) => petName.has(c.record.pet_id))
    .map((c) => ({ ...c, petName: petName.get(c.record.pet_id)! }));

  const spent = new Map<Category, number>();
  for (const t of (txRes?.data ?? []) as Tx[]) spent.set(t.category, (spent.get(t.category) ?? 0) + t.amount_cents);
  const limits = new Map(((budRes?.data ?? []) as { category: Category; limit_cents: number }[]).map((b) => [b.category, b.limit_cents]));

  const time = new Intl.DateTimeFormat('es-MX', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true });
  const notices = buildNotices({
    today: todayStr,
    tomorrow: tomorrowStr,
    bills: money ? upcoming((billsRes?.data ?? []) as Bill[], (paidRes?.data ?? []) as { bill_id: string; due_date: string }[], today, 7) : [],
    care,
    chores,
    events: events.map((e) => ({ id: e.id, title: e.title, date: e.date, startsAt: e.startsAt, allDay: e.all_day })),
    spent,
    limits,
    month,
    timeOf: (iso) => time.format(new Date(iso)),
  });

  if (notices.length === 0) return [];
  const { data: reads } = await db.from('notification_reads').select('key').in('key', notices.map((n) => n.key));
  const read = new Set(((reads ?? []) as { key: string }[]).map((r) => r.key));
  return notices.map((n) => ({ ...n, read: read.has(n.key) }));
}
