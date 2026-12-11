import { describe, expect, it } from 'vitest';
import { challengeProgress, choresForWeek, dateOfWeekday, type Chore } from '@/lib/tareas/week';

const chore = (o: Partial<Chore> = {}): Chore => ({
  id: 'c1', title: 'Basura', member_id: null, recurrence: 'weekly', weekday: 2, week_start: null, active: true, ...o,
});

describe('dateOfWeekday', () => {
  it('semana de lunes a domingo', () => {
    expect(dateOfWeekday('2027-03-08', 1)).toBe('2027-03-08');
    expect(dateOfWeekday('2027-03-08', 6)).toBe('2027-03-13');
    expect(dateOfWeekday('2027-03-08', 0)).toBe('2027-03-14');
  });
  it('cruza el fin de año', () => {
    expect(dateOfWeekday('2026-12-28', 0)).toBe('2027-01-03');
    expect(dateOfWeekday('2026-12-28', 5)).toBe('2027-01-01');
  });
});

describe('choresForWeek', () => {
  const w = '2027-03-08';
  it('repite lo semanal y solo incluye lo único de su semana', () => {
    const list = choresForWeek(
      [chore(), chore({ id: 'c2', title: 'Fiesta', recurrence: 'none', week_start: w, weekday: 6 }), chore({ id: 'c3', recurrence: 'none', week_start: '2027-03-01' })],
      [], w);
    expect(list.map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(list[0]!.date).toBe('2027-03-09');
  });
  it('marca hechas, ignora inactivas y ordena por día', () => {
    const list = choresForWeek(
      [chore({ id: 'a', weekday: 0, title: 'Domingo' }), chore({ id: 'b', weekday: 1, title: 'Lunes' }), chore({ id: 'x', active: false })],
      ['b'], w);
    expect(list.map((c) => [c.id, c.done])).toEqual([['b', true], ['a', false]]);
  });
});

describe('challengeProgress', () => {
  it('calcula avance y tope de 100 %', () => {
    expect(challengeProgress(20, 5, '2027-04-30', '2027-04-20')).toMatchObject({ pct: 25, reached: false, daysLeft: 10, ended: false });
    expect(challengeProgress(20, 25, '2027-04-30', '2027-04-20')).toMatchObject({ pct: 100, reached: true });
  });
  it('el último día aún no termina; el siguiente sí', () => {
    expect(challengeProgress(10, 1, '2027-04-30', '2027-04-30')).toMatchObject({ ended: false, daysLeft: 0 });
    expect(challengeProgress(10, 1, '2027-04-30', '2027-05-01')).toMatchObject({ ended: true, daysLeft: 0 });
  });
  it('meta cero no divide entre cero', () => {
    expect(challengeProgress(0, 0, '2027-04-30', '2027-04-01').pct).toBe(0);
  });
});
