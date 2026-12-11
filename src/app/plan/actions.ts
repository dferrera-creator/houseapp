'use server';

import { revalidatePath } from 'next/cache';
import { getFormatter, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { getMyHousehold } from '@/lib/household';
import { sendMails } from '@/lib/mail';
import { addDays, parseYmd, todayInTz } from '@/lib/onboarding/time';
import { itemsOf, loadWeekEvents } from '@/lib/ritual/data';
import { buildPlanEmail } from '@/lib/ritual/plan-email';
import { loadWeekChores } from '@/lib/tareas/data';
import { loadWeekBills } from '@/lib/finanzas/data';
import { buildSnapshots } from '@/lib/ritual/snapshot';
import { ymdKey } from '@/lib/ritual/week';
import { ensureLink } from '@/lib/share/link';
import { createClient } from '@/lib/db/server';

export type EnviarState = {
  error?: string;
  sent?: { count: number; names: string[] };
  warning?: string;
};

type Recipient = { member_id: string; name: string; email: string | null };

/** Nombres de quienes recibirían el plan y de quienes no tienen correo. Solo el administrador. */
export async function destinatarios(): Promise<{ withEmail: string[]; without: string[] }> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('plan_recipients');
  const rows = (data ?? []) as Recipient[];
  return { withEmail: rows.filter((r) => r.email).map((r) => r.name), without: rows.filter((r) => !r.email).map((r) => r.name) };
}

const schema = z.object({ week: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), elapsed: z.number().int().min(0).max(7 * 24 * 3600 * 1000).optional() });

export async function enviarPlan(_prev: EnviarState, formData: FormData): Promise<EnviarState> {
  const t = await getTranslations();
  const parsed = schema.safeParse({
    week: formData.get('week'),
    elapsed: formData.get('elapsed') ? Number(formData.get('elapsed')) : undefined,
  });
  if (!parsed.success) return { error: t('plan.errors.generic') };
  const { household } = await getMyHousehold();
  if (!household) return { error: t('plan.errors.generic') };
  if (household.myRole !== 'admin') return { error: t('plan.errors.forbidden') };

  const supabase = await createClient();
  const tz = household.timezone;
  const start = parseYmd(parsed.data.week);
  const { data: list } = await supabase
    .from('shopping_lists')
    .select('id')
    .eq('household_id', household.id)
    .eq('week_start', parsed.data.week)
    .maybeSingle();
  const items = list ? await itemsOf(supabase, list.id) : [];
  const events = await loadWeekEvents(supabase, household.id, start, tz);
  const bills = await loadWeekBills(supabase, household.id, parsed.data.week);
  const chores = await loadWeekChores(supabase, household.id, parsed.data.week);
  const tr0 = (k: string) => t(k as never);
  const { full: snapshot, scrubbed } = buildSnapshots({
    household: household.name,
    weekStart: parsed.data.week,
    tz,
    items,
    events,
    bills,
    chores,
    members: household.members,
    year: todayInTz(new Date(), tz).y,
    t: tr0,
  });

  const { data, error } = await supabase.rpc('record_plan_send', {
    p_week_start: parsed.data.week,
    p_snapshot: snapshot,
    p_snapshot_public: scrubbed,
  });
  if (error) return { error: error.code === '42501' ? t('plan.errors.forbidden') : t('plan.errors.generic') };
  const link = await ensureLink(supabase);
  const recipients = ((data ?? []) as Recipient[]).filter((r) => r.email);

  const fmt = await getFormatter();
  const day = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const short = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const weekLabel = t('plan.weekRange', { from: short(parsed.data.week), to: short(ymdKey(addDays(start, 6))) });
  const tr = (k: string, v?: Record<string, string | number>) => t(k as never, v as never);

  const mails = recipients.map((r) => ({ to: r.email!, ...buildPlanEmail(snapshot, r.name, tr, day, weekLabel, { link: link?.url }) }));
  const result = await sendMails(mails);
  const failedNames = recipients.filter((r) => result.failed.includes(r.email!)).map((r) => r.name);
  const sentNames = recipients.filter((r) => result.sent.includes(r.email!)).map((r) => r.name);

  await supabase.rpc('track_event', {
    p_name: 'plan_sent',
    p_props: {
      elapsed_ms: parsed.data.elapsed ?? null,
      recipients: recipients.length,
      failed: failedNames.length,
      items: items.length,
      events: events.length,
    },
  });
  revalidatePath('/plan');

  if (failedNames.length > 0) return { error: t('plan.errors.mail', { names: failedNames.join(', ') }), sent: { count: sentNames.length, names: sentNames } };
  return { sent: { count: sentNames.length, names: sentNames } };
}
