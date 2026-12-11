import { parseYmd } from '@/lib/onboarding/time';
import type { IconName } from '@/components/ui/Icon';

export const SPECIES = ['perro', 'gato', 'ave', 'pez', 'conejo', 'otro'] as const;
export type Species = (typeof SPECIES)[number];
export const SPECIES_ICON: Record<Species, IconName> = { perro: 'dog', gato: 'cat', ave: 'bird', pez: 'fish', conejo: 'rabbit', otro: 'paw' };

export const KINDS = ['vacuna', 'desparasitacion', 'consulta', 'medicamento', 'peso', 'bano', 'otro'] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_STYLE: Record<Kind, { icon: IconName; tint: 'azul' | 'verde' | 'rojo' | 'morado' | 'ambar' | 'rosa' | 'pino' }> = {
  vacuna: { icon: 'shield', tint: 'azul' },
  desparasitacion: { icon: 'bone', tint: 'verde' },
  consulta: { icon: 'heartPulse', tint: 'rojo' },
  medicamento: { icon: 'pill', tint: 'morado' },
  peso: { icon: 'scale', tint: 'ambar' },
  bano: { icon: 'drop', tint: 'pino' },
  otro: { icon: 'doc', tint: 'rosa' },
};

export type PetRecord = {
  id: string;
  pet_id: string;
  kind: Kind;
  title: string;
  done_on: string;
  next_due: string | null;
  weight_grams: number | null;
  cost_cents: number | null;
  notes: string | null;
};

const dayNum = (s: string) => {
  const { y, m, d } = parseYmd(s);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};
export const daysUntil = (today: string, date: string) => dayNum(date) - dayNum(today);

/** Edad en años y meses completos; null si no hay fecha o es futura. */
export function age(birth: string | null, today: string): { years: number; months: number } | null {
  if (!birth || birth > today) return null;
  const b = parseYmd(birth);
  const t = parseYmd(today);
  let months = (t.y - b.y) * 12 + (t.m - b.m);
  if (t.d < b.d) months -= 1;
  return { years: Math.floor(months / 12), months: months % 12 };
}

export type CareState = 'overdue' | 'soon' | 'later';
export type Care = { record: PetRecord; due: string; days: number; state: CareState };

/**
 * Próximos cuidados: de cada tipo de cuidado (misma clase y mismo nombre) cuenta solo el registro
 * más reciente, y solo si trae "próxima fecha". Así, aplicar el refuerzo de una vacuna reemplaza
 * el aviso anterior en vez de dejarlo vencido para siempre.
 */
export function upcomingCare(records: PetRecord[], today: string, soonDays = 14): Care[] {
  const latest = new Map<string, PetRecord>();
  for (const r of records) {
    const key = `${r.pet_id}|${r.kind}|${r.title.trim().toLowerCase()}`;
    const cur = latest.get(key);
    if (!cur || r.done_on > cur.done_on || (r.done_on === cur.done_on && r.id > cur.id)) latest.set(key, r);
  }
  return [...latest.values()]
    .filter((r) => r.next_due)
    .map((r) => {
      const days = daysUntil(today, r.next_due!);
      return { record: r, due: r.next_due!, days, state: (days < 0 ? 'overdue' : days <= soonDays ? 'soon' : 'later') as CareState };
    })
    .sort((a, b) => a.due.localeCompare(b.due) || a.record.title.localeCompare(b.record.title, 'es'));
}

/** Pesos en orden cronológico, para la gráfica; con varios en el mismo día se queda el último. */
export function weightSeries(records: PetRecord[]): { date: string; kg: number }[] {
  const byDay = new Map<string, number>();
  for (const r of [...records].filter((x) => x.kind === 'peso' && x.weight_grams).sort((a, b) => a.done_on.localeCompare(b.done_on) || a.id.localeCompare(b.id))) {
    byDay.set(r.done_on, r.weight_grams! / 1000);
  }
  return [...byDay.entries()].map(([date, kg]) => ({ date, kg }));
}

/** Kilos ('12.5', '12,5', '12') → gramos; inválido → null. */
export function parseKg(raw: string): number | null {
  const s = raw.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,3})?$/.test(s)) return null;
  const g = Math.round(Number(s) * 1000);
  return g >= 1 && g <= 200000 ? g : null;
}
