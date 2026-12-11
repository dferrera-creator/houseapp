import { describe, expect, it } from 'vitest';
import { computeStreak } from '@/lib/ritual/streak';

const sunday = { y: 2027, m: 2, d: 7 }; // se planea la semana del lunes 8 de febrero
const weeks = (...w: string[]) => w;

describe('computeStreak', () => {
  it('sin planes enviados: cero y sin meta', () => {
    const s = computeStreak([], sunday);
    expect(s).toMatchObject({ lastFour: 0, streak: 0, meetsGoal: false });
    expect(s.weeks).toHaveLength(4);
  });

  it('el plan de la semana que se planea cuenta cuando ya se envió', () => {
    const s = computeStreak(weeks('2027-02-08', '2027-02-01', '2027-01-25'), sunday);
    expect(s).toMatchObject({ lastFour: 3, streak: 3, meetsGoal: true });
    expect(s.weeks[0]).toEqual({ week: '2027-02-08', sent: true });
  });

  it('si el domingo aún no se envía, la referencia es la semana anterior y no se rompe la racha', () => {
    const s = computeStreak(weeks('2027-02-01', '2027-01-25', '2027-01-18'), sunday);
    expect(s).toMatchObject({ lastFour: 3, streak: 3, meetsGoal: true });
    expect(s.weeks[0]!.week).toBe('2027-02-01');
  });

  it('una semana saltada corta la racha pero la meta se mide en las últimas 4', () => {
    const s = computeStreak(weeks('2027-02-01', '2027-01-18', '2027-01-11'), sunday);
    expect(s).toMatchObject({ lastFour: 3, streak: 1, meetsGoal: true });
  });

  it('2 de 4 no llega a la meta', () => {
    const s = computeStreak(weeks('2027-02-01', '2027-01-11'), sunday);
    expect(s).toMatchObject({ lastFour: 2, streak: 1, meetsGoal: false });
  });

  it('cruza el fin de año', () => {
    const s = computeStreak(weeks('2027-01-04', '2026-12-28', '2026-12-21', '2026-12-14'), { y: 2027, m: 1, d: 3 });
    // el domingo 3 de enero se planea el lunes 4: ya enviado
    expect(s).toMatchObject({ lastFour: 4, streak: 4, meetsGoal: true });
    expect(s.weeks.map((w) => w.week)).toEqual(['2027-01-04', '2026-12-28', '2026-12-21', '2026-12-14']);
  });

  it('en lunes, la semana en curso es la de referencia si ya se envió', () => {
    const s = computeStreak(weeks('2027-02-08', '2027-02-01'), { y: 2027, m: 2, d: 8 });
    expect(s).toMatchObject({ lastFour: 2, streak: 2 });
    expect(s.weeks[0]!.week).toBe('2027-02-08');
  });

  it('semanas enviadas fuera de la ventana no suman a las últimas 4 pero sí a la racha', () => {
    const all = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(Date.UTC(2027, 1, 1) - i * 7 * 86400000);
      return d.toISOString().slice(0, 10);
    });
    const s = computeStreak(all, sunday);
    expect(s).toMatchObject({ lastFour: 4, streak: 6 });
  });
});
