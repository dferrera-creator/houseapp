import { describe, expect, it } from 'vitest';
import { dueDateIn, dueDatesBetween, dueInWeek, monthlyTotal, statusOf, upcoming, type Bill } from '@/lib/finanzas/due';

const bill = (o: Partial<Bill> = {}): Bill => ({
  id: 'b1', name: 'Luz', amount_cents: 60000, frequency: 'monthly', due_day: 10, due_month: null, remind_days: 3, active: true, ...o,
});

describe('dueDateIn', () => {
  it('ajusta el día 31 a fin de mes', () => {
    expect(dueDateIn(2027, 2, 31)).toBe('2027-02-28');
    expect(dueDateIn(2028, 2, 30)).toBe('2028-02-29');
    expect(dueDateIn(2027, 4, 31)).toBe('2027-04-30');
    expect(dueDateIn(2027, 1, 31)).toBe('2027-01-31');
  });
});

describe('dueDatesBetween', () => {
  it('mensual cruza año', () => {
    expect(dueDatesBetween(bill(), '2026-12-20', '2027-02-15')).toEqual(['2027-01-10', '2027-02-10']);
  });
  it('rango que termina antes del vencimiento no lo incluye, y el borde sí', () => {
    expect(dueDatesBetween(bill(), '2027-03-11', '2027-04-09')).toEqual([]);
    expect(dueDatesBetween(bill(), '2027-03-10', '2027-03-10')).toEqual(['2027-03-10']);
  });
  it('bimestral cae en meses alternos desde el mes de referencia', () => {
    const b = bill({ frequency: 'bimonthly', due_month: 2 });
    expect(dueDatesBetween(b, '2027-01-01', '2027-07-31')).toEqual(['2027-02-10', '2027-04-10', '2027-06-10']);
    const c = bill({ frequency: 'bimonthly', due_month: 12 });
    expect(dueDatesBetween(c, '2027-01-01', '2027-05-31')).toEqual(['2027-02-10', '2027-04-10']);
  });
  it('anual cae una vez', () => {
    const b = bill({ frequency: 'annual', due_month: 5, due_day: 31 });
    expect(dueDatesBetween(b, '2027-01-01', '2028-12-31')).toEqual(['2027-05-31', '2028-05-31']);
  });
  it('29 de febrero en año bisiesto y no bisiesto', () => {
    const b = bill({ due_day: 29 });
    expect(dueDatesBetween(b, '2027-02-01', '2027-02-28')).toEqual(['2027-02-28']);
    expect(dueDatesBetween(b, '2028-02-01', '2028-02-29')).toEqual(['2028-02-29']);
  });
});

describe('statusOf', () => {
  it('clasifica', () => {
    expect(statusOf('2027-03-01', '2027-03-05', false, '2027-03-11')).toBe('overdue');
    expect(statusOf('2027-03-05', '2027-03-05', false, '2027-03-11')).toBe('week');
    expect(statusOf('2027-03-11', '2027-03-05', false, '2027-03-11')).toBe('week');
    expect(statusOf('2027-03-15', '2027-03-05', false, '2027-03-11')).toBe('soon');
    expect(statusOf('2027-03-25', '2027-03-05', false, '2027-03-11')).toBe('later');
    expect(statusOf('2027-03-01', '2027-03-05', true, '2027-03-11')).toBe('paid');
  });
});

describe('upcoming', () => {
  const today = { y: 2027, m: 3, d: 12 };
  it('incluye vencido sin pagar y excluye pagado antiguo', () => {
    const list = upcoming([bill()], [{ bill_id: 'b1', due_date: '2027-03-10' }], today);
    expect(list.map((d) => [d.date, d.status])).toEqual([['2027-02-10', 'overdue'], ['2027-04-10', 'later']]);
    const list2 = upcoming([bill()], [], today);
    expect(list2[1]).toMatchObject({ date: '2027-03-10', status: 'overdue', days: -2 });
  });
  it('ignora inactivos y vencidos de más de 30 días', () => {
    expect(upcoming([bill({ active: false })], [], today)).toEqual([]);
    expect(upcoming([bill({ due_day: 1 })], [], { y: 2027, m: 6, d: 5 }).map((d) => d.date)).toEqual(['2027-06-01', '2027-07-01']);
  });
  it('ordena por fecha', () => {
    const list = upcoming([bill({ id: 'x', name: 'Z', due_day: 15 }), bill({ id: 'y', name: 'A', due_day: 14 })], [], today);
    expect(list.slice(0, 2).map((d) => d.bill.name)).toEqual(['A', 'Z']);
  });
});

describe('monthlyTotal', () => {
  it('normaliza frecuencias y cuenta los recibos sin monto', () => {
    const r = monthlyTotal([
      bill({ amount_cents: 60000 }),
      bill({ id: 'b2', frequency: 'bimonthly', due_month: 1, amount_cents: 20000 }),
      bill({ id: 'b3', frequency: 'annual', due_month: 1, amount_cents: 120000 }),
      bill({ id: 'b4', amount_cents: null }),
      bill({ id: 'b5', amount_cents: 99999, active: false }),
    ]);
    expect(r).toEqual({ cents: 80000, withoutAmount: 1 });
  });
});

describe('dueInWeek', () => {
  it('solo pendientes de la semana y sin montos', () => {
    const bills = [bill({ due_day: 9 }), bill({ id: 'b2', name: 'Agua', due_day: 14 })];
    const r = dueInWeek(bills, [{ bill_id: 'b1', due_date: '2027-03-09' }], '2027-03-08');
    expect(r).toEqual([{ date: '2027-03-14', name: 'Agua' }]);
    expect(Object.keys(r[0]!)).toEqual(['date', 'name']);
  });
});
