'use server';

import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { getMyHousehold } from '@/lib/household';
import { createClient } from '@/lib/supabase/server';

export type ListaState = { error?: string; ok?: boolean };

const itemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  quantity: z.string().trim().max(30).optional(),
  store: z.enum(['tianguis', 'super']),
});

function refresh() {
  revalidatePath('/lista');
  revalidatePath('/plan');
}

export async function agregarArticulo(listId: string, _prev: ListaState, formData: FormData): Promise<ListaState> {
  const t = await getTranslations('list.errors');
  const parsed = itemSchema.safeParse({
    name: formData.get('name'),
    quantity: String(formData.get('quantity') ?? ''),
    store: formData.get('store'),
  });
  if (!parsed.success) {
    const qty = parsed.error.issues.some((i) => i.path[0] === 'quantity');
    return { error: qty ? t('itemQuantity') : t('itemName') };
  }
  const { household } = await getMyHousehold();
  if (!household) return { error: t('generic') };
  const supabase = await createClient();
  const { error } = await supabase.from('shopping_items').insert({
    household_id: household.id,
    list_id: listId,
    name: parsed.data.name,
    quantity: parsed.data.quantity ? parsed.data.quantity : null,
    category: 'otros',
    store: parsed.data.store,
    source: 'manual',
    position: 999,
  });
  if (error) return { error: error.code === '42501' ? t('forbidden') : t('generic') };
  refresh();
  return { ok: true };
}

export async function marcarArticulo(itemId: string, checked: boolean): Promise<void> {
  const supabase = await createClient();
  await supabase.from('shopping_items').update({ checked }).eq('id', itemId);
  refresh();
}

export async function fijarSiempre(itemId: string, recurring: boolean): Promise<void> {
  const supabase = await createClient();
  await supabase.from('shopping_items').update({ recurring }).eq('id', itemId);
  refresh();
}

export async function quitarArticulo(itemId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from('shopping_items').delete().eq('id', itemId);
  refresh();
}
