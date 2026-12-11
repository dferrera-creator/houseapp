'use server';

import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { getMyHousehold } from '@/lib/household';
import { parseYmd, zonedTimeToUtc } from '@/lib/onboarding/time';
import { createClient } from '@/lib/supabase/server';

export type SemanaState = { error?: string; ok?: boolean };

const itemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  quantity: z.string().trim().max(30).optional(),
  store: z.enum(['tianguis', 'super']),
});

/** Agrega un artículo a la lista de la semana. */
export async function agregarArticulo(_prev: SemanaState, formData: FormData): Promise<SemanaState> {
  const t = await getTranslations('week.errors');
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
  const { data: list } = await supabase
    .from('shopping_lists')
    .select('id')
    .eq('household_id', household.id)
    .order('week_start', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!list) return { error: t('noList') };
  const { error } = await supabase.from('shopping_items').insert({
    household_id: household.id,
    list_id: list.id,
    name: parsed.data.name,
    quantity: parsed.data.quantity ? parsed.data.quantity : null,
    category: 'otros',
    store: parsed.data.store,
    source: 'manual',
    position: 999,
  });
  if (error) return { error: error.code === '42501' ? t('forbidden') : t('generic') };
  revalidatePath('/semana');
  return { ok: true };
}

export async function quitarArticulo(itemId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from('shopping_items').delete().eq('id', itemId);
  revalidatePath('/semana');
}

export async function quitarEvento(eventId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from('events').delete().eq('id', eventId);
  revalidatePath('/semana');
}

const moveSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

/** Mueve un evento a otro día u hora (hora local del hogar), conservando su duración. */
export async function moverEvento(eventId: string, _prev: SemanaState, formData: FormData): Promise<SemanaState> {
  const t = await getTranslations('week.errors');
  const parsed = moveSchema.safeParse({ date: formData.get('date'), time: formData.get('time') });
  if (!parsed.success) return { error: t('moveDate') };
  const { household } = await getMyHousehold();
  if (!household) return { error: t('generic') };
  const supabase = await createClient();
  const { data: ev } = await supabase.from('events').select('starts_at, ends_at').eq('id', eventId).maybeSingle();
  if (!ev) return { error: t('generic') };
  const [h, m] = parsed.data.time.split(':').map(Number) as [number, number];
  const startsAt = zonedTimeToUtc(parseYmd(parsed.data.date), h, m, household.timezone);
  if (Number.isNaN(startsAt.getTime())) return { error: t('moveDate') };
  const durationMs = ev.ends_at ? new Date(ev.ends_at).getTime() - new Date(ev.starts_at).getTime() : null;
  const endsAt = durationMs === null ? null : new Date(startsAt.getTime() + durationMs);
  const { data, error } = await supabase
    .from('events')
    .update({ starts_at: startsAt.toISOString(), ends_at: endsAt ? endsAt.toISOString() : null })
    .eq('id', eventId)
    .select('id');
  if (error || !data || data.length === 0) return { error: error?.code === '42501' ? t('forbidden') : t('generic') };
  revalidatePath('/semana');
  return { ok: true };
}
