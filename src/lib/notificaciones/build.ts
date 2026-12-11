import type { IconName, Tint } from '@/components/ui';
import type { Due } from '@/lib/finanzas/due';
import type { Care } from '@/lib/mascotas/care';
import type { Category } from '@/lib/presupuesto/summary';
import { budgetStatus } from '@/lib/presupuesto/summary';
import type { ChoreOccurrence } from '@/lib/tareas/week';

export type Tone = 'mal' | 'alerta' | 'info';
export type Notice = {
  /** Estable mientras el aviso sea el mismo (incluye fecha o estado): al leerlo no vuelve; uno nuevo sí. */
  key: string;
  /** Texto en messages: bell.items.<msg>. */
  msg: string;
  values: Record<string, string | number>;
  tone: Tone;
  icon: IconName;
  tint: Tint;
  href: string;
  /** Orden: primero lo más urgente y, dentro de eso, lo más cercano. */
  rank: number;
};

export type Input = {
  today: string;
  tomorrow: string;
  bills: Due[];
  care: (Care & { petName: string })[];
  chores: ChoreOccurrence[];
  events: { id: string; title: string; date: string; startsAt: string; allDay: boolean }[];
  /** Gasto del mes por categoría y límites del mes actual. */
  spent: Map<Category, number>;
  limits: Map<Category, number>;
  month: string;
  /** Hora local de un evento, ya formateada por quien llama. */
  timeOf: (startsAt: string) => string;
};

const URGENT = 0;
const SOON = 100;
const INFO = 200;

/** Avisos de hoy: lo vencido o por vencer, lo que toca hoy y lo que se acerca. Sin ruido: nada de "todo bien". */
export function buildNotices(i: Input): Notice[] {
  const out: Notice[] = [];

  for (const d of i.bills) {
    if (d.status === 'paid') continue;
    const name = d.bill.name;
    if (d.days < 0) out.push({ key: `bill:${d.bill.id}:${d.date}`, msg: 'billOverdue', values: { name, count: -d.days }, tone: 'mal', icon: 'wallet', tint: 'rojo', href: '/finanzas?vista=pagos', rank: URGENT + d.days });
    else if (d.days === 0) out.push({ key: `bill:${d.bill.id}:${d.date}`, msg: 'billToday', values: { name }, tone: 'alerta', icon: 'wallet', tint: 'ambar', href: '/finanzas?vista=pagos', rank: SOON });
    else if (d.days <= Math.max(1, d.bill.remind_days)) out.push({ key: `bill:${d.bill.id}:${d.date}`, msg: 'billSoon', values: { name, count: d.days }, tone: 'alerta', icon: 'wallet', tint: 'ambar', href: '/finanzas?vista=pagos', rank: SOON + d.days });
  }

  for (const c of i.care) {
    const values = { pet: c.petName, title: c.record.title, count: Math.abs(c.days) };
    const href = `/mascotas/${c.record.pet_id}`;
    if (c.days < 0) out.push({ key: `pet:${c.record.id}:${c.due}`, msg: 'petOverdue', values, tone: 'mal', icon: 'paw', tint: 'rosa', href, rank: URGENT + c.days });
    else if (c.days === 0) out.push({ key: `pet:${c.record.id}:${c.due}`, msg: 'petToday', values, tone: 'alerta', icon: 'paw', tint: 'rosa', href, rank: SOON });
    else if (c.days <= 7) out.push({ key: `pet:${c.record.id}:${c.due}`, msg: 'petSoon', values, tone: 'alerta', icon: 'paw', tint: 'rosa', href, rank: SOON + c.days });
  }

  for (const c of i.chores) {
    if (c.done || c.date > i.today) continue;
    const late = c.date < i.today;
    out.push({ key: `chore:${c.id}:${c.date}`, msg: late ? 'choreLate' : 'choreToday', values: { title: c.title }, tone: late ? 'mal' : 'info', icon: 'checkCircle', tint: late ? 'rojo' : 'morado', href: '/tareas', rank: late ? URGENT + 50 : SOON + 50 });
  }

  for (const e of i.events) {
    const today = e.date === i.today;
    if (!today && e.date !== i.tomorrow) continue;
    const time = e.allDay ? '' : i.timeOf(e.startsAt);
    const msg = today ? (e.allDay ? 'eventToday' : 'eventTodayAt') : e.allDay ? 'eventTomorrow' : 'eventTomorrowAt';
    out.push({ key: `event:${e.id}:${e.date}`, msg, values: { title: e.title, time }, tone: 'info', icon: 'calendar', tint: 'azul', href: `/calendario?vista=dia&fecha=${e.date}`, rank: INFO + (today ? 0 : 20) });
  }

  for (const [cat, limit] of i.limits) {
    const st = budgetStatus(i.spent.get(cat) ?? 0, limit);
    if (st.state === 'ok') continue;
    out.push({ key: `budget:${cat}:${i.month}:${st.state}`, msg: st.state === 'over' ? 'budgetOver' : 'budgetNear', values: { cat, pct: Math.round(st.pct) }, tone: st.state === 'over' ? 'mal' : 'alerta', icon: 'wallet', tint: st.state === 'over' ? 'rojo' : 'ambar', href: `/finanzas?vista=resumen&mes=${i.month}`, rank: st.state === 'over' ? URGENT + 80 : SOON + 80 });
  }

  return out.sort((a, b) => a.rank - b.rank || a.key.localeCompare(b.key));
}
