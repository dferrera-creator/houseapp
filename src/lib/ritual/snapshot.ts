import { parseYmd } from '@/lib/onboarding/time';
import { culturalForWeek } from './cultural';
import type { PlanSnapshot } from './plan-email';
import type { Occurrence } from './week';

type Tr = (key: string) => string;
type MemberLite = { id: string; display_name: string; birth_year: number | null };
type ItemLite = { name: string; quantity: string | null; store: 'tianguis' | 'super' };

export type SnapshotInput = {
  household: string;
  weekStart: string;
  tz: string;
  items: ItemLite[];
  events: Occurrence[];
  /** Pagos de la semana: solo nombre y fecha, nunca montos. */
  bills?: { date: string; name: string }[];
  /** Tareas de la semana (sin saber si ya se hicieron: el plan es una foto del domingo). */
  chores?: { date: string; title: string; member_id: string | null }[];
  members: MemberLite[];
  /** Año actual en la zona del hogar; sirve para saber quién es menor de edad. */
  year: number;
  t: Tr;
};

const isKid = (m: MemberLite, year: number) => m.birth_year !== null && year - m.birth_year < 18;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Reemplaza el nombre (y su primer nombre) de cada menor por una palabra genérica. */
export function scrubNames(text: string, names: string[], generic: string): string {
  let out = text;
  const variants = [...new Set(names.flatMap((n) => [n.trim(), n.trim().split(/\s+/)[0] ?? '']).filter((n) => n.length >= 2))]
    .sort((a, b) => b.length - a.length);
  for (const n of variants) {
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(n)}(?![\\p{L}\\p{N}])`, 'giu'), generic);
  }
  return out;
}

/**
 * Instantánea del plan. `full` es lo que reciben por correo quienes ya son parte del hogar;
 * `scrubbed` es la versión del enlace público: sin nombres de menores (ni como responsables
 * ni dentro de títulos o artículos).
 */
export function buildSnapshots(input: SnapshotInput): { full: PlanSnapshot; scrubbed: PlanSnapshot } {
  const { t, members, year } = input;
  const byId = new Map(members.map((m) => [m.id, m]));
  const timeFmt = new Intl.DateTimeFormat('es-MX', { timeZone: input.tz, hour: 'numeric', minute: '2-digit' });
  const full: PlanSnapshot = {
    household: input.household,
    weekStart: input.weekStart,
    items: input.items.map((i) => ({ name: i.name, quantity: i.quantity, store: i.store })),
    events: input.events.map((e) => ({
      date: e.date,
      label: e.all_day ? t('calendar.allDay') : timeFmt.format(new Date(e.startsAt)),
      title: e.title,
      who: e.member_id ? (byId.get(e.member_id)?.display_name ?? t('calendar.everyone')) : t('calendar.everyone'),
    })),
    cultural: culturalForWeek(parseYmd(input.weekStart)).map((c) => ({ date: c.date, name: t(`cultural.${c.id}`) })),
    ...(input.chores && input.chores.length > 0
      ? {
          chores: input.chores.map((c) => ({
            date: c.date,
            title: c.title,
            who: c.member_id ? (byId.get(c.member_id)?.display_name ?? t('calendar.everyone')) : t('calendar.everyone'),
          })),
        }
      : {}),
    ...(input.bills && input.bills.length > 0 ? { bills: input.bills.map((b) => ({ date: b.date, name: b.name })) } : {}),
  };

  const kids = members.filter((m) => isKid(m, year));
  const kidNames = kids.map((k) => k.display_name);
  const generic = t('share.aKid');
  const scrub = (s: string) => scrubNames(s, kidNames, generic);
  const kidIds = new Set(kids.map((k) => k.id));
  const scrubbed: PlanSnapshot = {
    ...full,
    ...(full.chores
      ? {
          chores: full.chores.map((c, idx) => ({
            ...c,
            title: scrub(c.title),
            who: input.chores![idx]!.member_id && kidIds.has(input.chores![idx]!.member_id!) ? generic : scrub(c.who),
          })),
        }
      : {}),
    ...(full.bills ? { bills: full.bills.map((b) => ({ ...b, name: scrub(b.name) })) } : {}),
    items: full.items.map((i) => ({ ...i, name: scrub(i.name), quantity: i.quantity ? scrub(i.quantity) : null })),
    events: full.events.map((e, idx) => ({
      ...e,
      title: scrub(e.title),
      who: input.events[idx]!.member_id && kidIds.has(input.events[idx]!.member_id!) ? generic : scrub(e.who),
    })),
  };
  return { full, scrubbed };
}
