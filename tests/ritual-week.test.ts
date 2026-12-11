import { describe, expect, it } from 'vitest';
import { eventsForWeek, mondayOf, planTargetWeek, weekDays, weekRangeUtc, type EventRow } from '@/lib/ritual/week';

const tz = 'America/Mexico_City';
const ev = (o: Partial<EventRow>): EventRow => ({
  id: 'e', title: 'x', starts_at: '2027-01-04T14:00:00Z', ends_at: null, all_day: false, member_id: null, recurrence: 'none', ...o,
});

describe('semanas', () => {
  it('mondayOf: de lunes a domingo da el mismo lunes', () => {
    for (const d of [4, 5, 6, 7, 8, 9, 10]) expect(mondayOf({ y: 2027, m: 1, d })).toEqual({ y: 2027, m: 1, d: 4 });
    expect(mondayOf({ y: 2027, m: 1, d: 11 })).toEqual({ y: 2027, m: 1, d: 11 });
  });
  it('mondayOf cruza de mes y de año', () => {
    expect(mondayOf({ y: 2027, m: 1, d: 1 })).toEqual({ y: 2026, m: 12, d: 28 });
  });
  it('planTargetWeek: el domingo planea el lunes siguiente; el lunes planea hoy', () => {
    expect(planTargetWeek({ y: 2027, m: 1, d: 10 })).toEqual({ y: 2027, m: 1, d: 11 });
    expect(planTargetWeek({ y: 2027, m: 1, d: 6 })).toEqual({ y: 2027, m: 1, d: 11 });
    expect(planTargetWeek({ y: 2027, m: 1, d: 11 })).toEqual({ y: 2027, m: 1, d: 11 });
  });
  it('weekDays devuelve 7 días seguidos', () => {
    const d = weekDays({ y: 2027, m: 1, d: 28 });
    expect(d).toHaveLength(7);
    expect(d[6]).toEqual({ y: 2027, m: 2, d: 3 });
  });
  it('weekRangeUtc usa la zona del hogar', () => {
    expect(weekRangeUtc({ y: 2027, m: 1, d: 4 }, tz)).toEqual({ from: '2027-01-04T06:00:00.000Z', to: '2027-01-11T06:00:00.000Z' });
  });
});

describe('eventsForWeek', () => {
  const monday = { y: 2027, m: 1, d: 11 };
  it('un evento sin repetición solo aparece en su semana', () => {
    expect(eventsForWeek([ev({})], { y: 2027, m: 1, d: 4 }, tz)).toHaveLength(1);
    expect(eventsForWeek([ev({})], monday, tz)).toHaveLength(0);
  });
  it('un evento semanal aparece cada semana, a la misma hora local, a partir de su primer día', () => {
    const e = ev({ recurrence: 'weekly', ends_at: '2027-01-04T15:00:00Z' });
    expect(eventsForWeek([e], { y: 2026, m: 12, d: 28 }, tz)).toHaveLength(0);
    const w = eventsForWeek([e], monday, tz);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ date: '2027-01-11', startsAt: '2027-01-11T14:00:00.000Z', endsAt: '2027-01-11T15:00:00.000Z' });
    expect(eventsForWeek([e], { y: 2027, m: 3, d: 1 }, tz)[0]!.date).toBe('2027-03-01');
  });
  it('conserva la hora local si hay cambio de horario (zona con horario de verano)', () => {
    const ny = 'America/New_York';
    const e = ev({ recurrence: 'weekly', starts_at: '2027-03-08T14:00:00Z' }); // 09:00 EST
    const after = eventsForWeek([e], { y: 2027, m: 3, d: 15 }, ny); // ya en EDT
    expect(after[0]!.startsAt).toBe('2027-03-15T13:00:00.000Z'); // 09:00 EDT
  });
  it('un evento cerca de la medianoche local cae en el día local correcto', () => {
    const e = ev({ starts_at: '2027-01-05T05:30:00Z' }); // 23:30 del lunes 4 en CDMX
    expect(eventsForWeek([e], { y: 2027, m: 1, d: 4 }, tz)[0]!.date).toBe('2027-01-04');
  });
  it('ordena por hora', () => {
    const a = ev({ id: 'a', starts_at: '2027-01-04T20:00:00Z' });
    const b = ev({ id: 'b', starts_at: '2027-01-04T14:00:00Z' });
    expect(eventsForWeek([a, b], { y: 2027, m: 1, d: 4 }, tz).map((o) => o.id)).toEqual(['b', 'a']);
  });
});

import { PANTRY_BASICS } from '@/lib/ritual/pantry';
import es from '../messages/es-MX.json';

describe('despensa: básicos', () => {
  it('hay básicos, sin repetirse, y todos tienen nombre en es-MX', () => {
    expect(PANTRY_BASICS.length).toBeGreaterThan(5);
    expect(new Set(PANTRY_BASICS.map((b) => b.id)).size).toBe(PANTRY_BASICS.length);
    for (const b of PANTRY_BASICS) expect((es.catalog as Record<string, string>)[b.id], b.id).toBeTruthy();
  });
});

import { CULTURAL_DATES, culturalForWeek } from '@/lib/ritual/cultural';

describe('calendario cultural', () => {
  it('cada fecha es válida, está en orden, sin repetirse, y tiene nombre en es-MX', () => {
    const seen = new Set<string>();
    let prev = '';
    for (const c of CULTURAL_DATES) {
      expect(c.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(new Date(`${c.date}T12:00:00Z`).getTime()), c.date).toBe(false);
      expect(c.date >= prev, c.date).toBe(true);
      prev = c.date;
      expect(seen.has(`${c.id}${c.date}`)).toBe(false);
      seen.add(`${c.id}${c.date}`);
      expect((es.cultural as Record<string, string>)[c.id], c.id).toBeTruthy();
    }
  });
  it('los feriados móviles caen en lunes y las celebraciones de domingo en domingo', () => {
    const wd = (id: string) => new Date(`${CULTURAL_DATES.find((c) => c.id === id)!.date}T12:00:00Z`).getUTCDay();
    expect([wd('constitucion'), wd('juarez'), wd('revolucion')]).toEqual([1, 1, 1]);
    expect([wd('domingo_ramos'), wd('domingo_resurreccion'), wd('padre')]).toEqual([0, 0, 0]);
  });
  it('culturalForWeek devuelve solo los de esa semana', () => {
    expect(culturalForWeek({ y: 2027, m: 11, d: 1 }).map((c) => c.id)).toEqual(['todos_santos', 'muertos']);
    expect(culturalForWeek({ y: 2027, m: 7, d: 5 })).toEqual([]);
  });
});
