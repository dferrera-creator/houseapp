import { readFileSync } from 'node:fs';
import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { CATALOG } from '@/lib/onboarding/catalog';
import { generateShoppingList, generateWeek, MAX_ITEMS, personEquivalents } from '@/lib/onboarding/generate';
import { buildOnboardingPayload, type Translate } from '@/lib/onboarding/payload';
import { addDays, todayInTz, weekday, zonedTimeToUtc } from '@/lib/onboarding/time';
import type { Answers } from '@/lib/onboarding/types';

const es = JSON.parse(readFileSync('messages/es-MX.json', 'utf8'));
const base: Answers = { size: 4, kids: [], shop: 'ambos', planDay: 0 };
const withKids = (kids: Answers['kids'], over: Partial<Answers> = {}): Answers => ({ ...base, size: kids.length + 2, kids, ...over });
const ids = (a: Answers) => generateShoppingList(a).map((i) => i.id);

describe('catálogo', () => {
  it('los ids son únicos', () => {
    expect(new Set(CATALOG.map((c) => c.id)).size).toBe(CATALOG.length);
  });
  it('todo producto tiene nombre y categoría en es-MX.json', () => {
    for (const c of CATALOG) {
      expect(es.catalog[c.id], c.id).toBeTruthy();
      expect(es.categories[c.category], c.category).toBeTruthy();
      expect(es.units[c.unit], c.unit).toBeTruthy();
    }
  });
  it('las reglas de cantidad son válidas', () => {
    for (const c of CATALOG) {
      expect(c.step, c.id).toBeGreaterThan(0);
      const per = c.perKid ? c.perKid.qty : c.perPerson;
      expect(per, c.id).toBeGreaterThan(0);
      if (c.perKid) expect(c.perKid.minAge).toBeLessThanOrEqual(c.perKid.maxAge);
    }
  });
});

describe('primera lista', () => {
  it('es determinista', () => {
    expect(generateShoppingList(base)).toEqual(generateShoppingList(base));
  });
  it('respeta el tope y nunca queda vacía ni repite productos', () => {
    for (let size = 1; size <= 10; size++) {
      for (const shop of ['tianguis', 'super', 'ambos'] as const) {
        const list = generateShoppingList({ ...base, size, shop });
        expect(list.length, `${size}/${shop}`).toBeGreaterThan(5);
        expect(list.length).toBeLessThanOrEqual(MAX_ITEMS);
        expect(new Set(list.map((i) => i.id)).size).toBe(list.length);
      }
    }
  });
  it('las cantidades son positivas y múltiplos del paso', () => {
    for (const item of generateShoppingList(withKids([{ name: 'A', age: 1 }, { name: 'B', age: 9 }]))) {
      const c = CATALOG.find((x) => x.id === item.id)!;
      expect(item.qty).toBeGreaterThan(0);
      expect(Math.abs(item.qty / c.step - Math.round(item.qty / c.step))).toBeLessThan(1e-6);
    }
  });
  it('crece con el tamaño del hogar', () => {
    const q = (size: number) => generateShoppingList({ ...base, size }).find((i) => i.id === 'jitomate')!.qty;
    expect(q(8)).toBeGreaterThan(q(2));
    expect(q(1)).toBeGreaterThanOrEqual(0.5);
  });
  it('los niños pesan menos que los adultos', () => {
    expect(personEquivalents({ ...base, size: 4, kids: [{ name: 'A', age: 1 }, { name: 'B', age: 4 }] })).toBeCloseTo(2 + 0.2 + 0.5);
    expect(personEquivalents({ ...base, size: 1 })).toBe(1);
  });
  it('bebés de 0 a 2 años agregan pañales, toallitas; papillas solo hasta 1 año', () => {
    expect(ids(withKids([{ name: 'A', age: 1 }]))).toEqual(expect.arrayContaining(['panales', 'toallitas', 'papillas']));
    const dos = ids(withKids([{ name: 'A', age: 2 }]));
    expect(dos).toContain('panales');
    expect(dos).not.toContain('papillas');
    expect(ids(base)).not.toContain('panales');
  });
  it('escolares agregan lonche y los bebés no', () => {
    expect(ids(withKids([{ name: 'A', age: 8 }]))).toEqual(expect.arrayContaining(['snackLonche', 'jugoLonche']));
    expect(ids(withKids([{ name: 'A', age: 1 }]))).not.toContain('snackLonche');
  });
  it('lo específico de niños nunca se recorta por el tope', () => {
    const list = ids(withKids([{ name: 'A', age: 1 }, { name: 'B', age: 8 }], { size: 8 }));
    expect(list).toEqual(expect.arrayContaining(['panales', 'toallitas', 'papillas', 'snackLonche', 'jugoLonche']));
  });
  it('cuenta cuántos niños: más niños, más pañales', () => {
    const q = (kids: Answers['kids']) => generateShoppingList(withKids(kids)).find((i) => i.id === 'panales')!.qty;
    expect(q([{ name: 'A', age: 1 }, { name: 'B', age: 2 }])).toBe(2);
    expect(q([{ name: 'A', age: 1 }])).toBe(1);
  });
  it('la lista sale variada: incluye limpieza, higiene y bebidas aun con tope', () => {
    const cats = new Set(generateShoppingList(withKids([{ name: 'A', age: 1 }, { name: 'B', age: 8 }], { size: 6 })).map((i) => i.category));
    for (const c of ['verduras', 'frutas', 'carnes', 'lacteos', 'panaderia', 'despensa', 'limpieza']) expect(cats.has(c as never), c).toBe(true);
    const plain = new Set(generateShoppingList(base).map((i) => i.category));
    for (const c of ['bebidas', 'higiene', 'limpieza']) expect(plain.has(c as never), c).toBe(true);
  });
  it('solo súper: todo va al súper', () => {
    expect(new Set(generateShoppingList({ ...base, shop: 'super' }).map((i) => i.store))).toEqual(new Set(['super']));
  });
  it('solo tianguis: lo del tianguis ahí; del súper solo lo esencial', () => {
    const list = generateShoppingList({ ...base, shop: 'tianguis' });
    for (const i of list) {
      const c = CATALOG.find((x) => x.id === i.id)!;
      if (i.store === 'super') expect(c.essential, i.id).toBe(true);
      else expect(c.tianguis, i.id).toBe(true);
    }
    expect(list.some((i) => i.store === 'tianguis')).toBe(true);
  });
  it('ambos: reparte entre las dos tiendas', () => {
    expect(new Set(generateShoppingList(base).map((i) => i.store))).toEqual(new Set(['tianguis', 'super']));
  });
});

describe('zonas horarias', () => {
  it('Ciudad de México es UTC-6 todo el año', () => {
    expect(zonedTimeToUtc({ y: 2027, m: 1, d: 10 }, 10, 0, 'America/Mexico_City').toISOString()).toBe('2027-01-10T16:00:00.000Z');
    expect(zonedTimeToUtc({ y: 2027, m: 7, d: 10 }, 10, 0, 'America/Mexico_City').toISOString()).toBe('2027-07-10T16:00:00.000Z');
  });
  it('respeta otras zonas del país', () => {
    expect(zonedTimeToUtc({ y: 2027, m: 1, d: 10 }, 10, 0, 'America/Tijuana').toISOString()).toBe('2027-01-10T18:00:00.000Z');
    expect(zonedTimeToUtc({ y: 2027, m: 1, d: 10 }, 10, 0, 'America/Cancun').toISOString()).toBe('2027-01-10T15:00:00.000Z');
  });
  it('hoy se calcula en la zona del hogar, no en UTC', () => {
    // 03:00 UTC del 11 dic = 21:00 del 10 dic en Ciudad de México
    expect(todayInTz(new Date('2026-12-11T03:00:00Z'), 'America/Mexico_City')).toEqual({ y: 2026, m: 12, d: 10 });
  });
  it('suma días y calcula el día de la semana', () => {
    expect(addDays({ y: 2026, m: 12, d: 30 }, 3)).toEqual({ y: 2027, m: 1, d: 2 });
    expect(weekday({ y: 2027, m: 1, d: 4 })).toBe(1); // lunes
  });
});

describe('primera semana', () => {
  const tz = 'America/Mexico_City';
  const wed = { y: 2027, m: 1, d: 6 }; // miércoles
  const local = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' }).format(new Date(iso));

  it('el plan cae la primera vez que toca el día elegido', () => {
    const e = generateWeek({ ...base, planDay: 0 }, wed, tz).find((x) => x.kind === 'plan')!;
    expect(local(e.startsAt)).toContain('2027-01-10'); // domingo
    expect(local(e.startsAt)).toContain('10:00');
  });
  it('si hoy es el día del plan, el plan es hoy', () => {
    const e = generateWeek({ ...base, planDay: 3 }, wed, tz).find((x) => x.kind === 'plan')!;
    expect(local(e.startsAt)).toContain('2027-01-06');
  });
  it('el mandado es el mismo día del plan, por la tarde', () => {
    const ev = generateWeek(base, wed, tz);
    const plan = ev.find((x) => x.kind === 'plan')!;
    for (const m of ev.filter((x) => x.kind === 'mandado')) {
      expect(local(m.startsAt).slice(0, 10)).toBe(local(plan.startsAt).slice(0, 10));
      expect(new Date(m.startsAt).getTime()).toBeGreaterThan(zonedTimeToUtc({ y: 2027, m: 1, d: 10 }, 12, 59, tz).getTime());
    }
  });
  it('un mandado por tienda: dos con ambos, uno con solo una', () => {
    const k = (shop: Answers['shop']) => generateWeek({ ...base, shop }, wed, tz).filter((e) => e.kind === 'mandado').map((e) => e.titleKey);
    expect(k('ambos')).toEqual(['mandadoTianguis', 'mandadoSuper']);
    expect(k('tianguis')).toEqual(['mandadoTianguis']);
    expect(k('super')).toEqual(['mandadoSuper']);
  });
  it('la escuela es de lunes a viernes solo para niños de 3 a 17', () => {
    const kids = [{ name: 'Bebé', age: 2 }, { name: 'Peque', age: 3 }, { name: 'Joven', age: 17 }];
    const ev = generateWeek(withKids(kids), wed, tz).filter((e) => e.kind === 'escuela');
    expect(ev.every((e) => e.name !== 'Bebé')).toBe(true);
    expect(new Set(ev.map((e) => e.name))).toEqual(new Set(['Peque', 'Joven']));
    for (const e of ev) {
      const wd = new Date(e.startsAt).getUTCDay();
      expect(wd).toBeGreaterThanOrEqual(1);
      expect(wd).toBeLessThanOrEqual(5);
    }
    // miércoles 6 → jueves, viernes, lunes, martes, miércoles = 5 días por niño
    expect(ev.filter((e) => e.name === 'Peque')).toHaveLength(5);
  });
  it('cada evento de escuela apunta al niño correcto', () => {
    const kids = [{ name: 'A', age: 6 }, { name: 'B', age: 9 }];
    for (const e of generateWeek(withKids(kids), wed, tz).filter((x) => x.kind === 'escuela')) {
      expect(kids[e.kidIndex!]!.name).toBe(e.name);
    }
  });
  it('todo cae dentro de los 7 días y termina después de empezar', () => {
    const end = zonedTimeToUtc(addDays(wed, 7), 0, 0, tz).getTime();
    const start = zonedTimeToUtc(wed, 0, 0, tz).getTime();
    for (const e of generateWeek(withKids([{ name: 'A', age: 7 }]), wed, tz)) {
      expect(new Date(e.startsAt).getTime()).toBeGreaterThanOrEqual(start);
      expect(new Date(e.endsAt).getTime()).toBeLessThan(end);
      expect(new Date(e.endsAt).getTime()).toBeGreaterThan(new Date(e.startsAt).getTime());
    }
  });
  it('sin niños no hay escuela y para cualquier día del plan hay plan', () => {
    for (let d = 0; d <= 6; d++) {
      const ev = generateWeek({ ...base, planDay: d }, wed, tz);
      expect(ev.filter((e) => e.kind === 'plan')).toHaveLength(1);
      expect(ev.some((e) => e.kind === 'escuela')).toBe(false);
    }
  });
});

describe('carga útil para guardar', () => {
  const t = createTranslator({ locale: 'es-MX', messages: es }) as unknown as Translate;
  const a: Answers = { size: 4, kids: [{ name: 'Mateo', age: 7 }, { name: 'Inés', age: 1 }], shop: 'ambos', planDay: 0 };
  const now = new Date('2027-01-06T18:00:00Z'); // miércoles 12:00 en CDMX
  const p = buildOnboardingPayload(a, now, 'America/Mexico_City', t);

  it('fecha de inicio en la zona del hogar y respuestas tal cual', () => {
    expect(p.p_week_start).toBe('2027-01-06');
    expect([p.p_size, p.p_shop, p.p_plan_day]).toEqual([4, 'ambos', 0]);
    expect(p.p_kids).toEqual([{ name: 'Mateo', age: 7 }, { name: 'Inés', age: 1 }]);
  });
  it('nombres y cantidades salen localizados', () => {
    const by = Object.fromEntries(p.p_items.map((i) => [i.name, i.quantity]));
    expect(by['Jitomate']).toMatch(/^\d+(\.\d+)? kg$/);
    expect(by['Pañales']).toBe('1 paquete');
    expect(by['Leche']).toMatch(/ l$/);
    expect(by['Huevo']).toMatch(/ piezas$/);
    expect(p.p_items.every((i) => !i.name.includes('{') && !i.quantity.includes('{'))).toBe(true);
  });
  it('los eventos tienen título en español y dueño por índice de niño', () => {
    const school = p.p_events.filter((e) => e.kind === 'escuela');
    expect(school.length).toBeGreaterThan(0);
    for (const e of school) expect(e.title).toBe('Escuela de Mateo');
    expect(school.every((e) => e.kid_index === 0)).toBe(true);
    expect(p.p_events.map((e) => e.title)).toEqual(expect.arrayContaining(['Plan de la semana', 'Mandado en el tianguis', 'Mandado en el súper']));
  });
  it('cabe en los límites de la función SQL', () => {
    expect(p.p_items.length).toBeLessThanOrEqual(60);
    expect(p.p_events.length).toBeLessThanOrEqual(80);
    expect(p.p_items.every((i) => i.name.length <= 80 && i.quantity.length <= 30)).toBe(true);
  });
});
