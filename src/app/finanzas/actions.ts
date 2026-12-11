'use server';

import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { getMyHousehold } from '@/lib/household';
import { createClient } from '@/lib/db/server';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, parseAmount } from '@/lib/presupuesto/summary';

export type ReciboState = { error?: string; ok?: boolean };

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  amount: z.string().trim().regex(/^\d{1,7}(\.\d{1,2})?$/).or(z.literal('')),
  frequency: z.enum(['monthly', 'bimonthly', 'annual']),
  day: z.coerce.number().int().min(1).max(31),
  month: z.coerce.number().int().min(1).max(12).or(z.literal('')),
  remind: z.coerce.number().int().min(0).max(14),
});

function refresh() {
  revalidatePath('/finanzas');
  revalidatePath('/plan');
}

/** Crea (billId = null) o edita un pago recurrente. */
export async function guardarRecibo(billId: string | null, _prev: ReciboState, formData: FormData): Promise<ReciboState> {
  const t = await getTranslations('finance.errors');
  const raw = {
    name: formData.get('name'),
    amount: String(formData.get('amount') ?? '').replace(/[\s,$]/g, ''),
    frequency: formData.get('frequency'),
    day: formData.get('day'),
    month: String(formData.get('month') ?? ''),
    remind: formData.get('remind'),
  };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0]);
    return { error: field === 'name' ? t('name') : field === 'amount' ? t('amount') : field === 'day' ? t('day') : field === 'month' ? t('month') : field === 'remind' ? t('remind') : t('generic') };
  }
  const v = parsed.data;
  if (v.frequency !== 'monthly' && v.month === '') return { error: t('month') };
  const { household } = await getMyHousehold();
  if (!household) return { error: t('generic') };
  if (household.myRole === 'staff') return { error: t('forbidden') };

  const row = {
    name: v.name,
    amount_cents: v.amount === '' ? null : Math.round(Number(v.amount) * 100),
    frequency: v.frequency,
    due_day: v.day,
    due_month: v.frequency === 'monthly' ? null : v.month,
    remind_days: v.remind,
  };
  const supabase = await createClient();
  if (billId === null) {
    const { error } = await supabase.from('recurring_bills').insert({ ...row, household_id: household.id });
    if (error) return { error: error.code === '42501' ? t('forbidden') : t('generic') };
  } else {
    const { data, error } = await supabase.from('recurring_bills').update(row).eq('id', billId).select('id');
    if (error || !data || data.length === 0) return { error: error?.code === '42501' ? t('forbidden') : t('generic') };
  }
  refresh();
  return { ok: true };
}

export async function quitarRecibo(billId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from('recurring_bills').delete().eq('id', billId);
  refresh();
}

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export async function marcarPagado(billId: string, dueDate: string): Promise<void> {
  if (!z.string().uuid().safeParse(billId).success || !ymd.safeParse(dueDate).success) return;
  const { household } = await getMyHousehold();
  if (!household || household.myRole === 'staff') return;
  const supabase = await createClient();
  await supabase.from('bill_payments').insert({ household_id: household.id, bill_id: billId, due_date: dueDate });
  refresh();
}

export async function deshacerPago(billId: string, dueDate: string): Promise<void> {
  if (!z.string().uuid().safeParse(billId).success || !ymd.safeParse(dueDate).success) return;
  const supabase = await createClient();
  await supabase.from('bill_payments').delete().eq('bill_id', billId).eq('due_date', dueDate);
  refresh();
}

/* ---------- Movimientos y presupuesto ---------- */


const movimientoSchema = z.object({
  kind: z.enum(['income', 'expense']),
  amount: z.string(),
  category: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().trim().max(120),
});

function refreshMoney() {
  revalidatePath('/finanzas');
}

/** Crea (id = null) o edita un movimiento. */
export async function guardarMovimiento(id: string | null, _prev: ReciboState, formData: FormData): Promise<ReciboState> {
  const t = await getTranslations('finance.errors');
  const parsed = movimientoSchema.safeParse({
    kind: formData.get('kind'),
    amount: String(formData.get('amount') ?? ''),
    category: String(formData.get('category') ?? ''),
    date: String(formData.get('date') ?? ''),
    note: String(formData.get('note') ?? ''),
  });
  if (!parsed.success) return { error: parsed.error.issues.some((i) => i.path[0] === 'date') ? t('date') : t('generic') };
  const v = parsed.data;
  const cents = parseAmount(v.amount);
  if (cents === null) return { error: t('amount') };
  const allowed: readonly string[] = v.kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!allowed.includes(v.category)) return { error: t('category') };
  if (Number.isNaN(new Date(`${v.date}T12:00:00Z`).getTime())) return { error: t('date') };
  const { household } = await getMyHousehold();
  if (!household) return { error: t('generic') };
  if (household.myRole === 'staff') return { error: t('forbidden') };
  const row = { kind: v.kind, amount_cents: cents, category: v.category, occurred_on: v.date, note: v.note === '' ? null : v.note };
  const supabase = await createClient();
  if (id === null) {
    const { error } = await supabase.from('transactions').insert({ ...row, household_id: household.id });
    if (error) return { error: error.code === '42501' ? t('forbidden') : t('generic') };
  } else {
    const { data, error } = await supabase.from('transactions').update(row).eq('id', id).select('id');
    if (error || !data || data.length === 0) return { error: error?.code === '42501' ? t('forbidden') : t('generic') };
  }
  refreshMoney();
  return { ok: true };
}

export async function quitarMovimiento(id: string): Promise<void> {
  if (!z.string().uuid().safeParse(id).success) return;
  const supabase = await createClient();
  await supabase.from('transactions').delete().eq('id', id);
  refreshMoney();
}

/** Define o cambia el límite mensual de una categoría de gasto; vacío lo quita. */
export async function guardarPresupuesto(_prev: ReciboState, formData: FormData): Promise<ReciboState> {
  const t = await getTranslations('finance.errors');
  const category = String(formData.get('category') ?? '');
  if (!(EXPENSE_CATEGORIES as readonly string[]).includes(category)) return { error: t('category') };
  const raw = String(formData.get('limit') ?? '').trim();
  const { household } = await getMyHousehold();
  if (!household) return { error: t('generic') };
  if (household.myRole === 'staff') return { error: t('forbidden') };
  const supabase = await createClient();
  if (raw === '') {
    await supabase.from('budgets').delete().eq('category', category);
  } else {
    const cents = parseAmount(raw);
    if (cents === null) return { error: t('limit') };
    const { data: existing } = await supabase.from('budgets').select('category').eq('household_id', household.id).eq('category', category).maybeSingle();
    const { error } = existing
      ? await supabase.from('budgets').update({ limit_cents: cents, updated_at: new Date().toISOString() }).eq('category', category)
      : await supabase.from('budgets').insert({ household_id: household.id, category, limit_cents: cents });
    if (error) return { error: error.code === '42501' ? t('forbidden') : t('generic') };
  }
  refreshMoney();
  return { ok: true };
}
