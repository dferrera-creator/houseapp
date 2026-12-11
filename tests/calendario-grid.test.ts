import { describe, expect, it } from 'vitest';
import { layoutDay, monthGrid, parseDate, shiftDate } from '@/lib/calendario/grid';

describe('monthGrid', () => {
  it('filas de lunes a domingo que cubren el mes', () => {
    const g = monthGrid(2027, 3); // marzo 2027 empieza lunes y termina miércoles
    expect(g[0]![0]).toEqual({ date: '2027-03-01', inMonth: true });
    expect(g).toHaveLength(5);
    expect(g.at(-1)![6]!.date).toBe('2027-04-04');
    expect(g.every((w) => w.length === 7)).toBe(true);
  });
  it('incluye días del mes anterior y marca los que no son del mes', () => {
    const g = monthGrid(2027, 1); // enero 2027 empieza viernes
    expect(g[0]!.map((c) => c.date)[0]).toBe('2026-12-28');
    expect(g[0]!.filter((c) => !c.inMonth)).toHaveLength(4);
  });
  it('febrero de 4 semanas exactas y mes de 6 filas', () => {
    expect(monthGrid(2027, 2)).toHaveLength(4); // 1 feb lunes, 28 días
    expect(monthGrid(2027, 8)).toHaveLength(6); // 1 ago domingo, 31 días
  });
  it('cruza el fin de año', () => {
    const g = monthGrid(2026, 12);
    expect(g.at(-1)!.some((c) => c.date === '2027-01-03')).toBe(true);
  });
});

describe('layoutDay', () => {
  it('eventos que no se traslapan ocupan todo el ancho', () => {
    const r = layoutDay([{ item: 'a', startMin: 540, endMin: 600 }, { item: 'b', startMin: 600, endMin: 660 }]);
    expect(r.map((b) => [b.item, b.lane, b.lanes])).toEqual([['a', 0, 1], ['b', 0, 1]]);
  });
  it('traslapados se reparten en carriles', () => {
    const r = layoutDay([{ item: 'a', startMin: 540, endMin: 660 }, { item: 'b', startMin: 570, endMin: 630 }, { item: 'c', startMin: 660, endMin: 700 }]);
    const by = Object.fromEntries(r.map((b) => [b.item, b]));
    expect([by.a!.lane, by.a!.lanes]).toEqual([0, 2]);
    expect([by.b!.lane, by.b!.lanes]).toEqual([1, 2]);
    expect([by.c!.lane, by.c!.lanes]).toEqual([0, 1]);
  });
  it('sin fin dura una hora; mínimo 30 min; recorta a 24 h', () => {
    const [a, b, c] = layoutDay([{ item: 'a', startMin: 600, endMin: null }, { item: 'b', startMin: 700, endMin: 705 }, { item: 'c', startMin: 1430, endMin: 1600 }]);
    expect([a!.startMin, a!.endMin]).toEqual([600, 660]);
    expect(b!.endMin - b!.startMin).toBe(30);
    expect(c!.endMin).toBe(1440);
  });
  it('lista vacía', () => {
    expect(layoutDay([])).toEqual([]);
  });
});

describe('parseDate y shiftDate', () => {
  it('rechaza fechas imposibles', () => {
    expect(parseDate('2027-02-30')).toBeNull();
    expect(parseDate('2027-2-3')).toBeNull();
    expect(parseDate(undefined)).toBeNull();
    expect(parseDate('2028-02-29')).toEqual({ y: 2028, m: 2, d: 29 });
  });
  it('mueve según la vista, ajustando fin de mes', () => {
    expect(shiftDate({ y: 2027, m: 1, d: 31 }, 'mes', 1)).toEqual({ y: 2027, m: 2, d: 28 });
    expect(shiftDate({ y: 2027, m: 1, d: 1 }, 'mes', -1)).toEqual({ y: 2026, m: 12, d: 1 });
    expect(shiftDate({ y: 2027, m: 3, d: 8 }, 'semana', 1)).toEqual({ y: 2027, m: 3, d: 15 });
    expect(shiftDate({ y: 2027, m: 3, d: 1 }, 'dia', -1)).toEqual({ y: 2027, m: 2, d: 28 });
  });
});
