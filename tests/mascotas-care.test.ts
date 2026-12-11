import { describe, expect, it } from 'vitest';
import { age, daysUntil, parseKg, upcomingCare, weightSeries, type PetRecord } from '@/lib/mascotas/care';

const rec = (o: Partial<PetRecord>): PetRecord => ({
  id: Math.random().toString(36).slice(2), pet_id: 'p1', kind: 'vacuna', title: 'Rabia', done_on: '2027-01-10', next_due: null, weight_grams: null, cost_cents: null, notes: null, ...o,
});

describe('age', () => {
  it('años y meses completos', () => {
    expect(age('2024-03-15', '2027-04-14')).toEqual({ years: 3, months: 0 });
    expect(age('2024-03-15', '2027-04-15')).toEqual({ years: 3, months: 1 });
    expect(age('2026-12-20', '2027-03-19')).toEqual({ years: 0, months: 2 });
  });
  it('sin fecha o futura es null; el mismo día es cero', () => {
    expect(age(null, '2027-01-01')).toBeNull();
    expect(age('2027-02-01', '2027-01-01')).toBeNull();
    expect(age('2027-01-01', '2027-01-01')).toEqual({ years: 0, months: 0 });
  });
});

describe('upcomingCare', () => {
  const today = '2027-04-10';
  it('clasifica vencido, pronto y más adelante, ordenado por fecha', () => {
    const c = upcomingCare([
      rec({ title: 'A', next_due: '2027-06-01' }), rec({ title: 'B', next_due: '2027-04-01' }), rec({ title: 'C', next_due: '2027-04-24' }), rec({ title: 'D', next_due: '2027-04-25' }),
    ], today);
    expect(c.map((x) => [x.record.title, x.state])).toEqual([['B', 'overdue'], ['C', 'soon'], ['D', 'later'], ['A', 'later']]);
    expect(c[0]!.days).toBe(-9);
  });
  it('hoy cuenta como pronto, no como vencido', () => {
    expect(upcomingCare([rec({ next_due: today })], today)[0]!.state).toBe('soon');
  });
  it('un registro nuevo del mismo cuidado reemplaza el aviso anterior', () => {
    const c = upcomingCare([
      rec({ id: 'a', done_on: '2026-04-01', next_due: '2027-04-01' }),
      rec({ id: 'b', done_on: '2027-04-05', next_due: '2028-04-05' }),
    ], today);
    expect(c).toHaveLength(1);
    expect(c[0]!.due).toBe('2028-04-05');
  });
  it('si el más reciente no trae próxima fecha, ya no hay aviso', () => {
    expect(upcomingCare([rec({ id: 'a', done_on: '2026-04-01', next_due: '2027-04-01' }), rec({ id: 'b', done_on: '2027-04-05', next_due: null })], today)).toEqual([]);
  });
  it('mascotas y cuidados distintos no se pisan', () => {
    const c = upcomingCare([rec({ pet_id: 'p1', next_due: '2027-05-01' }), rec({ pet_id: 'p2', next_due: '2027-05-02' }), rec({ kind: 'bano', title: 'Rabia', next_due: '2027-05-03' })], today);
    expect(c).toHaveLength(3);
  });
  it('el título se compara sin importar mayúsculas ni espacios', () => {
    expect(upcomingCare([rec({ id: 'a', title: 'Rabia ', done_on: '2026-01-01', next_due: '2027-01-01' }), rec({ id: 'b', title: 'rabia', done_on: '2027-01-02', next_due: '2028-01-02' })], today)).toHaveLength(1);
  });
});

describe('weightSeries', () => {
  it('ordena por fecha, ignora otros tipos y deja el último del día', () => {
    const s = weightSeries([
      rec({ id: '2', kind: 'peso', done_on: '2027-03-01', weight_grams: 12000 }),
      rec({ id: '1', kind: 'peso', done_on: '2027-02-01', weight_grams: 11500 }),
      rec({ id: '3', kind: 'peso', done_on: '2027-03-01', weight_grams: 12100 }),
      rec({ kind: 'consulta', weight_grams: 99999 }),
    ]);
    expect(s).toEqual([{ date: '2027-02-01', kg: 11.5 }, { date: '2027-03-01', kg: 12.1 }]);
  });
});

describe('parseKg y daysUntil', () => {
  it('acepta coma o punto y rechaza lo demás', () => {
    expect(parseKg('12,5')).toBe(12500);
    expect(parseKg('0.25')).toBe(250);
    for (const x of ['', '0', 'mucho', '1.2345', '-3', '300']) expect(parseKg(x), x).toBeNull();
  });
  it('días entre fechas cruzando año', () => {
    expect(daysUntil('2026-12-31', '2027-01-02')).toBe(2);
    expect(daysUntil('2027-01-02', '2026-12-31')).toBe(-2);
  });
});
