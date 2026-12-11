'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { createClient } from '@/lib/db/server';
import { getMyHousehold } from '@/lib/household';
import { KINDS, parseKg, SPECIES } from '@/lib/mascotas/care';
import { todayInTz, ymdToString } from '@/lib/onboarding/time';
import { parseAmount } from '@/lib/presupuesto/summary';

export type MascotaState = { error?: string; ok?: boolean };

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const uuid = z.string().uuid();
const valid = (s: string) => !Number.isNaN(new Date(`${s}T12:00:00Z`).getTime());
const opt = (v: FormDataEntryValue | null) => {
  const s = String(v ?? '').trim();
  return s === '' ? null : s;
};

function refresh(id?: string) {
  revalidatePath('/mascotas');
  if (id) revalidatePath(`/mascotas/${id}`);
}

const petSchema = z.object({
  name: z.string().trim().min(1).max(40),
  species: z.enum(SPECIES),
  sex: z.enum(['macho', 'hembra', 'desconocido']),
  birth: ymd.or(z.literal('')),
  breed: z.string().trim().max(60),
  color: z.string().trim().max(40),
  microchip: z.string().trim().max(40),
  vetName: z.string().trim().max(80),
  vetPhone: z.string().trim().max(30),
  food: z.string().trim().max(120),
  notes: z.string().trim().max(500),
});

export async function guardarMascota(petId: string | null, _prev: MascotaState, formData: FormData): Promise<MascotaState> {
  const t = await getTranslations('pets.errors');
  const g = (k: string) => String(formData.get(k) ?? '');
  const parsed = petSchema.safeParse({
    name: g('name'), species: g('species'), sex: g('sex'), birth: g('birth'), breed: g('breed'), color: g('color'),
    microchip: g('microchip'), vetName: g('vetName'), vetPhone: g('vetPhone'), food: g('food'), notes: g('notes'),
  });
  if (!parsed.success) {
    const f = String(parsed.error.issues[0]?.path[0]);
    return { error: f === 'name' ? t('name') : f === 'species' ? t('species') : f === 'birth' ? t('birth') : t('generic') };
  }
  const v = parsed.data;
  const { household } = await getMyHousehold();
  if (!household) return { error: t('generic') };
  if (household.myRole === 'staff') return { error: t('forbidden') };
  const today = ymdToString(todayInTz(new Date(), household.timezone));
  if (v.birth !== '' && (!valid(v.birth) || v.birth > today)) return { error: t('birth') };
  const nz = (s: string) => (s === '' ? null : s);
  const row = {
    name: v.name, species: v.species, sex: v.sex, birth_date: nz(v.birth), breed: nz(v.breed), color: nz(v.color),
    neutered: formData.get('neutered') === 'on', microchip: nz(v.microchip), vet_name: nz(v.vetName), vet_phone: nz(v.vetPhone),
    food: nz(v.food), notes: nz(v.notes),
  };
  const supabase = await createClient();
  if (petId === null) {
    const { error } = await supabase.from('pets').insert({ ...row, household_id: household.id });
    if (error) return { error: error.code === '42501' ? t('forbidden') : t('generic') };
  } else {
    const { data, error } = await supabase.from('pets').update(row).eq('id', petId).select('id');
    if (error || !data || data.length === 0) return { error: error?.code === '42501' ? t('forbidden') : t('generic') };
  }
  refresh(petId ?? undefined);
  return { ok: true };
}

export async function quitarMascota(petId: string): Promise<void> {
  if (!uuid.safeParse(petId).success) return;
  const supabase = await createClient();
  await supabase.from('pets').delete().eq('id', petId);
  refresh();
  redirect('/mascotas');
}

const recordSchema = z.object({
  kind: z.enum(KINDS),
  title: z.string().trim().min(1).max(80),
  date: ymd,
  next: ymd.or(z.literal('')),
  weight: z.string(),
  cost: z.string(),
  notes: z.string().trim().max(300),
});

export async function guardarRegistro(petId: string, recordId: string | null, _prev: MascotaState, formData: FormData): Promise<MascotaState> {
  const t = await getTranslations('pets.errors');
  if (!uuid.safeParse(petId).success) return { error: t('generic') };
  const g = (k: string) => String(formData.get(k) ?? '');
  const parsed = recordSchema.safeParse({ kind: g('kind'), title: g('title'), date: g('date'), next: g('next'), weight: g('weight'), cost: g('cost'), notes: g('notes') });
  if (!parsed.success) {
    const f = String(parsed.error.issues[0]?.path[0]);
    return { error: f === 'title' ? t('title') : f === 'date' ? t('date') : f === 'next' ? t('date') : t('generic') };
  }
  const v = parsed.data;
  if (!valid(v.date) || (v.next !== '' && !valid(v.next))) return { error: t('date') };
  if (v.next !== '' && v.next < v.date) return { error: t('next') };
  let grams: number | null = null;
  if (v.kind === 'peso' || v.weight.trim() !== '') {
    grams = parseKg(v.weight);
    if (grams === null) return { error: t('weight') };
  }
  let cost: number | null = null;
  if (v.cost.trim() !== '') {
    cost = parseAmount(v.cost);
    if (cost === null) return { error: t('cost') };
  }
  const { household } = await getMyHousehold();
  if (!household) return { error: t('generic') };
  if (household.myRole === 'staff') return { error: t('forbidden') };
  const row = {
    kind: v.kind, title: v.title, done_on: v.date, next_due: v.next === '' ? null : v.next,
    weight_grams: grams, cost_cents: cost, notes: opt(formData.get('notes')),
  };
  const supabase = await createClient();
  if (recordId === null) {
    const { error } = await supabase.from('pet_records').insert({ ...row, household_id: household.id, pet_id: petId });
    if (error) return { error: error.code === '42501' ? t('forbidden') : t('generic') };
  } else {
    const { data, error } = await supabase.from('pet_records').update(row).eq('id', recordId).select('id');
    if (error || !data || data.length === 0) return { error: error?.code === '42501' ? t('forbidden') : t('generic') };
  }
  refresh(petId);
  return { ok: true };
}

export async function quitarRegistro(petId: string, recordId: string): Promise<void> {
  if (!uuid.safeParse(recordId).success || !uuid.safeParse(petId).success) return;
  const supabase = await createClient();
  await supabase.from('pet_records').delete().eq('id', recordId);
  refresh(petId);
}
