import type { IconName } from '@/components/ui/Icon';
import type { Tint } from '@/components/ui/Card';

export type Kind = 'income' | 'expense';

export const INCOME_CATEGORIES = ['salario', 'extra', 'regalo', 'otro_ingreso'] as const;
export const EXPENSE_CATEGORIES = ['despensa', 'hogar', 'servicios', 'transporte', 'salud', 'educacion', 'ocio', 'mascotas', 'otro_gasto'] as const;
export type Category = (typeof INCOME_CATEGORIES)[number] | (typeof EXPENSE_CATEGORIES)[number];

/** Ícono, tinte y color de gráfica de cada categoría. Los colores de gráfica se distinguen entre sí y siempre van con etiqueta. */
export const CATEGORY_STYLE: Record<Category, { icon: IconName; tint: Tint; color: string }> = {
  salario: { icon: 'wallet', tint: 'verde', color: '#1f7a52' },
  extra: { icon: 'sparkles', tint: 'verde', color: '#2a9d8f' },
  regalo: { icon: 'bell', tint: 'verde', color: '#6b7f3a' },
  otro_ingreso: { icon: 'plus', tint: 'verde', color: '#5a6b68' },
  despensa: { icon: 'cart', tint: 'naranja', color: '#d9663b' },
  hogar: { icon: 'home', tint: 'azul', color: '#3e7cb1' },
  servicios: { icon: 'drop', tint: 'pino', color: '#0f4c45' },
  transporte: { icon: 'clock', tint: 'morado', color: '#8a5fbf' },
  salud: { icon: 'heartPulse', tint: 'rojo', color: '#c8394a' },
  educacion: { icon: 'doc', tint: 'ambar', color: '#d49a1c' },
  ocio: { icon: 'sparkles', tint: 'rosa', color: '#b5578c' },
  mascotas: { icon: 'paw', tint: 'rosa', color: '#8c3b69' },
  otro_gasto: { icon: 'more', tint: 'pino', color: '#7a8a87' },
};

export type Tx = { id: string; kind: Kind; amount_cents: number; category: Category; occurred_on: string; note: string | null };

export type Summary = {
  income: number;
  expense: number;
  /** Ingresos menos gastos; negativo si se gastó más de lo que entró. */
  balance: number;
  byCategory: { category: Category; cents: number; pct: number }[];
};

export function summarize(txs: Tx[]): Summary {
  let income = 0;
  let expense = 0;
  const per = new Map<Category, number>();
  for (const t of txs) {
    if (t.kind === 'income') income += t.amount_cents;
    else {
      expense += t.amount_cents;
      per.set(t.category, (per.get(t.category) ?? 0) + t.amount_cents);
    }
  }
  const byCategory = [...per.entries()]
    .map(([category, cents]) => ({ category, cents, pct: expense === 0 ? 0 : Math.round((cents / expense) * 100) }))
    .sort((a, b) => b.cents - a.cents || a.category.localeCompare(b.category));
  return { income, expense, balance: income - expense, byCategory };
}

export type BudgetState = 'ok' | 'near' | 'over';
export function budgetStatus(spent: number, limit: number): { pct: number; state: BudgetState; left: number } {
  const pct = limit <= 0 ? 0 : Math.round((spent / limit) * 100);
  return { pct, state: spent > limit ? 'over' : pct >= 80 ? 'near' : 'ok', left: limit - spent };
}

/** 'YYYY-MM' → primer y último día, y mes anterior/siguiente. Inválido → null. */
export function parseMonth(s: string | undefined | null): { y: number; m: number } | null {
  const mt = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(s ?? '');
  return mt ? { y: Number(mt[1]), m: Number(mt[2]) } : null;
}
export const monthKey = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;
export const shiftMonth = (y: number, m: number, d: number) => {
  const idx = y * 12 + (m - 1) + d;
  return { y: Math.floor(idx / 12), m: (idx % 12) + 1 };
};
export function monthBounds(y: number, m: number) {
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${monthKey(y, m)}-01`, to: `${monthKey(y, m)}-${String(last).padStart(2, '0')}` };
}

/** Pesos con hasta dos decimales ('450', '450.5') → centavos; inválido → null. */
export function parseAmount(raw: string): number | null {
  const s = raw.replace(/[\s,$]/g, '');
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  return cents >= 1 ? cents : null;
}
