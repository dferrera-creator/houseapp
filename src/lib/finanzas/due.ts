import { addDays, parseYmd, ymdToString, type YMD } from '@/lib/onboarding/time';

export type Frequency = 'monthly' | 'bimonthly' | 'annual';
export type Bill = {
  id: string;
  name: string;
  amount_cents: number | null;
  frequency: Frequency;
  due_day: number;
  due_month: number | null;
  remind_days: number;
  active: boolean;
};
export type Status = 'overdue' | 'week' | 'soon' | 'later' | 'paid';
export type Due = { bill: Bill; date: string; status: Status; days: number };

const dim = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Día de vencimiento ajustado a fin de mes (31 → 28/29/30 donde haga falta). */
export function dueDateIn(year: number, month: number, day: number): string {
  return ymdToString({ y: year, m: month, d: Math.min(day, dim(year, month)) });
}

const dayNumber = (s: string) => {
  const { y, m, d } = parseYmd(s);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};
export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from);

const appliesTo = (b: Bill, month: number) => {
  if (b.frequency === 'monthly') return true;
  const ref = b.due_month ?? 1;
  if (b.frequency === 'annual') return month === ref;
  return (((month - ref) % 2) + 2) % 2 === 0;
};

/** Fechas de vencimiento de un recibo entre `from` y `to` (inclusive), ambas 'YYYY-MM-DD'. */
export function dueDatesBetween(b: Bill, from: string, to: string): string[] {
  const a = parseYmd(from);
  const z = parseYmd(to);
  const out: string[] = [];
  let y = a.y;
  let m = a.m;
  while (y < z.y || (y === z.y && m <= z.m)) {
    if (appliesTo(b, m)) {
      const d = dueDateIn(y, m, b.due_day);
      if (d >= from && d <= to) out.push(d);
    }
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

export function statusOf(date: string, today: string, paid: boolean, weekEnd: string): Status {
  if (paid) return 'paid';
  if (date < today) return 'overdue';
  if (date <= weekEnd) return 'week';
  return daysBetween(today, date) <= 14 ? 'soon' : 'later';
}

/**
 * Vencimientos desde 30 días atrás sin pagar hasta `ahead` días adelante. Los vencidos más
 * viejos de 30 días no se muestran: se asume que ya no son accionables.
 */
export function upcoming(
  bills: Bill[],
  paid: { bill_id: string; due_date: string }[],
  today: YMD,
  ahead = 30,
  lookBack = 30,
): Due[] {
  const t = ymdToString(today);
  const from = ymdToString(addDays(today, -lookBack));
  const to = ymdToString(addDays(today, ahead));
  const weekEnd = ymdToString(addDays(today, 6));
  const paidSet = new Set(paid.map((p) => `${p.bill_id}|${p.due_date}`));
  const out: Due[] = [];
  for (const bill of bills) {
    if (!bill.active) continue;
    for (const date of dueDatesBetween(bill, from, to)) {
      const isPaid = paidSet.has(`${bill.id}|${date}`);
      // Lo pagado hace tiempo no estorba: solo se muestra si es de hoy en adelante.
      if (isPaid && date < t) continue;
      out.push({ bill, date, status: statusOf(date, t, isPaid, weekEnd), days: daysBetween(t, date) });
    }
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || x.bill.name.localeCompare(y.bill.name, 'es'));
}

/** Equivalente mensual aproximado de lo recurrente activo con monto (en centavos). */
export function monthlyTotal(bills: Bill[]): { cents: number; withoutAmount: number } {
  let cents = 0;
  let withoutAmount = 0;
  for (const b of bills) {
    if (!b.active) continue;
    if (b.amount_cents === null) { withoutAmount += 1; continue; }
    cents += b.frequency === 'monthly' ? b.amount_cents : b.frequency === 'bimonthly' ? b.amount_cents / 2 : b.amount_cents / 12;
  }
  return { cents: Math.round(cents), withoutAmount };
}

/** Vencimientos pendientes de la semana del plan (lunes a domingo), sin montos. */
export function dueInWeek(bills: Bill[], paid: { bill_id: string; due_date: string }[], weekStart: string): { date: string; name: string }[] {
  const end = ymdToString(addDays(parseYmd(weekStart), 6));
  const paidSet = new Set(paid.map((p) => `${p.bill_id}|${p.due_date}`));
  return bills
    .filter((b) => b.active)
    .flatMap((b) => dueDatesBetween(b, weekStart, end).filter((d) => !paidSet.has(`${b.id}|${d}`)).map((date) => ({ date, name: b.name })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'es'));
}
