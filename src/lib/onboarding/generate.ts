import { CATALOG } from './catalog';
import { addDays, weekday, zonedTimeToUtc, type YMD } from './time';
import type { Answers, SuggestedEvent, SuggestedItem } from './types';

/** Tope de artículos de la primera lista: lo bastante llena para sentirse tuya, no para abrumar. */
export const MAX_ITEMS = 30;

/** Cuánto "pesa" un niño frente a un adulto al calcular cantidades. */
export function kidWeight(age: number): number {
  if (age < 2) return 0.2;
  if (age < 6) return 0.5;
  if (age < 12) return 0.7;
  return 1;
}

export function personEquivalents(a: Answers): number {
  const adults = Math.max(a.size - a.kids.length, 1);
  return adults + a.kids.reduce((sum, k) => sum + kidWeight(k.age), 0);
}

const roundUp = (n: number, step: number) => Math.round(Math.ceil(n / step - 1e-9) * step * 100) / 100;

/** Primera lista de compras: determinista, dividida por tienda y con tope de artículos. */
export function generateShoppingList(a: Answers): SuggestedItem[] {
  const eq = personEquivalents(a);
  const picked: (SuggestedItem & { priority: number; order: number })[] = [];

  CATALOG.forEach((c, order) => {
    let qty: number;
    if (c.perKid) {
      const n = a.kids.filter((k) => k.age >= c.perKid.minAge && k.age <= c.perKid.maxAge).length;
      if (n === 0) return;
      qty = roundUp(n * c.perKid.qty, c.step);
    } else {
      qty = Math.max(c.step, roundUp(c.perPerson * eq, c.step));
    }

    let store: 'tianguis' | 'super';
    if (a.shop === 'super') store = 'super';
    else if (c.tianguis) store = 'tianguis';
    else if (a.shop === 'ambos' || c.essential) store = 'super';
    else return; // solo tianguis: lo que ahí no se consigue y no es esencial se omite

    picked.push({ id: c.id, category: c.category, store, qty, unit: c.unit, priority: c.priority, order });
  });

  // Se llena por prioridad; dentro de cada una, el cupo se reparte entre categorías
  // (una por turno) para que la lista salga variada y no solo de verduras.
  const chosen: typeof picked = [];
  for (const priority of [1, 2, 3]) {
    const tier = picked.filter((p) => p.priority === priority);
    const byCategory = new Map<string, typeof picked>();
    for (const p of tier) byCategory.set(p.category, [...(byCategory.get(p.category) ?? []), p]);
    const queues = [...byCategory.values()];
    for (let round = 0; queues.some((q) => q.length > round); round++) {
      for (const q of queues) {
        const item = q[round];
        if (item && chosen.length < MAX_ITEMS) chosen.push(item);
      }
    }
  }
  return chosen
    .sort((x, y) => x.order - y.order)
    .map(({ priority: _p, order: _o, ...item }) => item);
}

type Slot = { h: number; m: number };
const PLAN: [Slot, Slot] = [{ h: 10, m: 0 }, { h: 10, m: 10 }];
const MANDADO_TIANGUIS: [Slot, Slot] = [{ h: 13, m: 0 }, { h: 14, m: 30 }];
const MANDADO_SUPER: [Slot, Slot] = [{ h: 16, m: 30 }, { h: 18, m: 0 }];
const SCHOOL: [Slot, Slot] = [{ h: 8, m: 0 }, { h: 14, m: 0 }];

/**
 * Primera semana: los próximos 7 días desde hoy. El plan cae en la primera vez que toca
 * el día elegido; el mandado, ese mismo día por la tarde (dos si compran en tianguis y
 * súper); la escuela, de lunes a viernes para cada niño de 3 a 17 años.
 */
export function generateWeek(a: Answers, today: YMD, tz: string): SuggestedEvent[] {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const at = (day: YMD, [s, e]: [Slot, Slot]) => ({
    startsAt: zonedTimeToUtc(day, s.h, s.m, tz).toISOString(),
    endsAt: zonedTimeToUtc(day, e.h, e.m, tz).toISOString(),
  });
  const events: SuggestedEvent[] = [];

  const planDay = days.find((d) => weekday(d) === a.planDay)!;
  events.push({ kind: 'plan', titleKey: 'plan', kidIndex: null, ...at(planDay, PLAN) });
  if (a.shop !== 'super') {
    events.push({ kind: 'mandado', titleKey: 'mandadoTianguis', kidIndex: null, ...at(planDay, MANDADO_TIANGUIS) });
  }
  if (a.shop !== 'tianguis') {
    events.push({ kind: 'mandado', titleKey: 'mandadoSuper', kidIndex: null, ...at(planDay, MANDADO_SUPER) });
  }

  a.kids.forEach((kid, kidIndex) => {
    if (kid.age < 3 || kid.age > 17) return;
    for (const day of days) {
      const wd = weekday(day);
      if (wd >= 1 && wd <= 5) {
        events.push({ kind: 'escuela', titleKey: 'school', name: kid.name, kidIndex, ...at(day, SCHOOL) });
      }
    }
  });

  return events.sort((x, y) => x.startsAt.localeCompare(y.startsAt));
}
