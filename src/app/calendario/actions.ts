'use server';

import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { getMyHousehold } from '@/lib/household';
import { parseYmd, zonedTimeToUtc } from '@/lib/onboarding/time';
import { createClient } from '@/lib/supabase/server';

export type EventoState = { error?: string; ok?: boolean };

const schema = z.object({
  title: z.string().trim().min(1).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal('')),
  end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal('')),
  allDay: z.boolean(),
  member: z.string().uuid().or(z.literal('')),
  weekly: z.boolean(),
});

function refresh() {
  revalidatePath('/calendario');
  revalidatePath('/plan');
}

/** Crea (eventId = null) o edita un evento. Las horas se interpretan en la zona del hogar. */
export async function guardarEvento(eventId: string | null, _prev: EventoState, formData: FormData): Promise<EventoState> {
  const t = await getTranslations('calendar.errors');
  const parsed = schema.safeParse({
    title: formData.get('title'),
    date: formData.get('date'),
    start: String(formData.get('start') ?? ''),
    end: String(formData.get('end') ?? ''),
    allDay: formData.get('allDay') === 'on',
    member: String(formData.get('member') ?? ''),
    weekly: formData.get('weekly') === 'on',
  });
  if (!parsed.success) {
    return { error: parsed.error.issues.some((i) => i.path[0] === 'title') ? t('title') : t('date') };
  }
  const v = parsed.data;
  if (!v.allDay && v.start === '') return { error: t('date') };
  const { household } = await getMyHousehold();
  if (!household) return { error: t('generic') };

  const day = parseYmd(v.date);
  const hm = (s: string) => s.split(':').map(Number) as [number, number];
  const startsAt = v.allDay ? zonedTimeToUtc(day, 0, 0, household.timezone) : zonedTimeToUtc(day, ...hm(v.start), household.timezone);
  if (Number.isNaN(startsAt.getTime())) return { error: t('date') };
  let endsAt: Date | null = null;
  if (!v.allDay && v.end !== '') {
    endsAt = zonedTimeToUtc(day, ...hm(v.end), household.timezone);
    if (endsAt.getTime() <= startsAt.getTime()) return { error: t('range') };
  }

  const supabase = await createClient();
  const row = {
    title: v.title,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt ? endsAt.toISOString() : null,
    all_day: v.allDay,
    member_id: v.member === '' ? null : v.member,
    recurrence: v.weekly ? 'weekly' : 'none',
  };
  if (eventId === null) {
    const { error } = await supabase.from('events').insert({ ...row, household_id: household.id, kind: 'otro', source: 'manual' });
    if (error) return { error: error.code === '42501' ? t('forbidden') : error.code === '23503' ? t('generic') : t('generic') };
  } else {
    const { data, error } = await supabase.from('events').update(row).eq('id', eventId).select('id');
    if (error || !data || data.length === 0) return { error: error?.code === '42501' ? t('forbidden') : t('generic') };
  }
  refresh();
  return { ok: true };
}

export async function quitarEvento(eventId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from('events').delete().eq('id', eventId);
  refresh();
}
