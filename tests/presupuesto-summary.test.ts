import { describe, expect, it } from 'vitest';
import { budgetStatus, monthBounds, monthKey, parseAmount, parseMonth, shiftMonth, summarize, type Tx } from '@/lib/presupuesto/summary';

const tx = (o: Partial<Tx>): Tx => ({ id: Math.random().toString(), kind: 'expense', amount_cents: 100, category: 'despensa', occurred_on: '2027-04-02', note: null, ...o });

describe('summarize', () => {
  it('suma ingresos y gastos y calcula el saldo', () => {
    const s = summarize([tx({ kind: 'income', category: 'salario', amount_cents: 1000000 }), tx({ amount_cents: 250000 }), tx({ amount_cents: 50000, category: 'ocio' })]);
    expect(s).toMatchObject({ income: 1000000, expense: 300000, balance: 700000 });
  });
  it('saldo negativo cuando se gasta más de lo que entra', () => {
    expect(summarize([tx({ amount_cents: 500 }), tx({ kind: 'income', category: 'extra', amount_cents: 200 })]).balance).toBe(-300);
  });
  it('agrupa gastos por categoría, ordena de mayor a menor y no mezcla ingresos', () => {
    const s = summarize([tx({ category: 'ocio', amount_cents: 100 }), tx({ category: 'despensa', amount_cents: 300 }), tx({ category: 'despensa', amount_cents: 100 }), tx({ kind: 'income', category: 'salario', amount_cents: 9999 })]);
    expect(s.byCategory.map((c) => [c.category, c.cents, c.pct])).toEqual([['despensa', 400, 80], ['ocio', 100, 20]]);
  });
  it('sin movimientos todo es cero', () => {
    expect(summarize([])).toEqual({ income: 0, expense: 0, balance: 0, byCategory: [] });
  });
});

describe('budgetStatus', () => {
  it('ok, cerca (80 %) y excedido', () => {
    expect(budgetStatus(5000, 10000)).toMatchObject({ pct: 50, state: 'ok', left: 5000 });
    expect(budgetStatus(8000, 10000).state).toBe('near');
    expect(budgetStatus(10000, 10000).state).toBe('near');
    expect(budgetStatus(10001, 10000)).toMatchObject({ state: 'over', left: -1 });
  });
  it('límite cero no divide entre cero', () => {
    expect(budgetStatus(10, 0).pct).toBe(0);
  });
});

describe('meses', () => {
  it('parsea y rechaza', () => {
    expect(parseMonth('2027-04')).toEqual({ y: 2027, m: 4 });
    expect(parseMonth('2027-13')).toBeNull();
    expect(parseMonth('2027-4')).toBeNull();
    expect(parseMonth(undefined)).toBeNull();
  });
  it('mueve de mes cruzando año', () => {
    expect(shiftMonth(2027, 1, -1)).toEqual({ y: 2026, m: 12 });
    expect(shiftMonth(2027, 12, 1)).toEqual({ y: 2028, m: 1 });
    expect(monthKey(2027, 3)).toBe('2027-03');
  });
  it('límites del mes, bisiesto incluido', () => {
    expect(monthBounds(2028, 2)).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthBounds(2027, 2).to).toBe('2027-02-28');
    expect(monthBounds(2027, 12).to).toBe('2027-12-31');
  });
});

describe('parseAmount', () => {
  it('acepta pesos con comas y símbolo', () => {
    expect(parseAmount('450')).toBe(45000);
    expect(parseAmount('$1,234.50')).toBe(123450);
    expect(parseAmount('0.1')).toBe(10);
  });
  it('rechaza vacío, cero, negativos y texto', () => {
    for (const x of ['', '0', '0.00', '-5', 'mucho', '1.234', '12345678']) expect(parseAmount(x), x).toBeNull();
  });
});
