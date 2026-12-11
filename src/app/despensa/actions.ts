'use server';

import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { getMyHousehold } from '@/lib/household';
import { currentList } from '@/lib/ritual/data';
import { PANTRY_BASICS } from '@/lib/ritual/pantry';
import { createClient } from '@/lib/supabase/server';

export type DespensaState = { error?: string; ok?: boolean; message?: string };

function refresh() {
  revalidatePath('/despensa');
  revalidatePath('/lista');
  revalidatePath('/plan');
}

const schema = z.object({ name: z.string().trim().min(1).max(80), store: z.enum(['tianguis', 'super']) });

export async function agregarProducto(_prev: DespensaState, formData: FormData): Promise<DespensaState> {
  const t = await getTranslations('pantry');
  const parsed = schema.safeParse({ name: formData.get('name'), store: formData.get('store') });
  if (!parsed.success) return { error: t('errors.name') };
  const { household } = await getMyHousehold();
  if (!household) return { error: t('errors.generic') };
  const supabase = await createClient();
  const { error } = await supabase.from('pantry_items').insert({
    household_id: household.id,
    name: parsed.data.name,
    store: parsed.data.store,
    category: 'otros',
    status: 'tengo',
  });
  if (error) {
    if (error.code === '23505') return { error: t('errors.duplicate') };
    return { error: error.code === '42501' ? t('errors.forbidden') : t('errors.generic') };
  }
  refresh();
  return { ok: true, message: t('added', { name: parsed.data.name }) };
}

export async function agregarBasicos(_prev: DespensaState): Promise<DespensaState> {
  const t = await getTranslations('pantry');
  const tc = await getTranslations('catalog');
  const { household } = await getMyHousehold();
  if (!household) return { error: t('errors.generic') };
  const supabase = await createClient();
  const { data: have } = await supabase.from('pantry_items').select('name').eq('household_id', household.id);
  const known = new Set((have ?? []).map((r) => String(r.name).trim().toLowerCase()));
  const rows = PANTRY_BASICS.map((b) => ({
    household_id: household.id,
    name: tc(b.id),
    category: b.category,
    store: 'super' as const,
    status: 'tengo' as const,
  })).filter((r) => !known.has(r.name.trim().toLowerCase()));
  const { data, error } = rows.length
    ? await supabase.from('pantry_items').insert(rows).select('id')
    : { data: [], error: null };
  if (error) return { error: error.code === '42501' ? t('errors.forbidden') : t('errors.generic') };
  refresh();
  return { ok: true, message: t('basicsAdded', { n: data?.length ?? 0 }) };
}

/** "Me falta": marca el producto y lo pasa a la lista de la semana (sin duplicarlo). */
export async function marcarFalta(pantryId: string, missing: boolean): Promise<void> {
  const { household } = await getMyHousehold();
  if (!household || household.myRole === 'staff') return;
  const supabase = await createClient();
  const { data: p } = await supabase
    .from('pantry_items')
    .update({ status: missing ? 'falta' : 'tengo' })
    .eq('id', pantryId)
    .select('name, store, category')
    .maybeSingle();
  if (missing && p) {
    const list = await currentList(supabase, household.id, household.timezone, true);
    if (list) {
      const { data: existing } = await supabase
        .from('shopping_items')
        .select('id')
        .eq('list_id', list.id)
        .eq('checked', false)
        .ilike('name', p.name)
        .limit(1);
      if (!existing || existing.length === 0) {
        await supabase.from('shopping_items').insert({
          household_id: household.id,
          list_id: list.id,
          name: p.name,
          category: p.category,
          store: p.store,
          source: 'sugerido',
          position: 500,
        });
      }
    }
  }
  refresh();
}

export async function quitarProducto(pantryId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from('pantry_items').delete().eq('id', pantryId);
  refresh();
}
