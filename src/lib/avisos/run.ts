import type { DbClient as SupabaseClient } from '@/lib/db/client';
import { getFormatter, getTranslations } from 'next-intl/server';
import { addDays, parseYmd, todayInTz, ymdToString } from '@/lib/onboarding/time';
import { itemsOf, loadWeekEvents } from '@/lib/ritual/data';
import { buildPlanEmail } from '@/lib/ritual/plan-email';
import { loadWeekChores } from '@/lib/tareas/data';
import { loadWeekBills } from '@/lib/finanzas/data';
import { buildSnapshots } from '@/lib/ritual/snapshot';
import { linkUrl } from '@/lib/share/link';
import { decryptToken } from '@/lib/share/token';
import { sendMails, type Mail } from '@/lib/mail';
import { serviceClient } from '@/lib/db/server';
import { autoSendBlocker, autoSendDue, mondaySummaryDue } from './due';

type Household = { id: string; name: string; timezone: string };
type Recipient = { name: string; email: string | null };
export type RunResult = {
  households: number;
  monday: { sent: number; skipped: number };
  auto: { sent: number; skipped: number };
};

type Deps = { send?: (m: Mail[]) => Promise<{ sent: string[]; failed: string[] }> };

/** Marca el aviso como "en curso". Falla si ya salió (o lo está mandando otra ejecución). */
async function claim(db: SupabaseClient, household: string, kind: 'monday_summary' | 'auto_plan', week: string) {
  const { error } = await db.from('notification_log').insert({ household_id: household, kind, week_start: week });
  return !error;
}
async function release(db: SupabaseClient, household: string, kind: string, week: string) {
  await db.from('notification_log').delete().eq('household_id', household).eq('kind', kind).eq('week_start', week);
}
async function track(db: SupabaseClient, household: string, name: string, props: Record<string, unknown>) {
  await db.from('product_events').insert({ household_id: household, name, props });
}

async function currentLinkUrl(db: SupabaseClient, household: string): Promise<string | null> {
  const { data } = await db.from('share_links').select('token_enc').eq('household_id', household).is('revoked_at', null).maybeSingle();
  const token = data ? decryptToken(data.token_enc as string) : null;
  return token ? linkUrl(token) : null;
}

/**
 * Corre los avisos que ya tocan: resumen del lunes a las 8:00 y envío automático del plan el
 * domingo a las 20:00 (hora de cada hogar). Es seguro llamarlo cada pocos minutos: cada aviso se
 * "reclama" en notification_log y no sale dos veces.
 */
export async function runAvisos(now: Date, deps: Deps = {}): Promise<RunResult> {
  const send = deps.send ?? sendMails;
  const db = serviceClient();
  const t = await getTranslations();
  const fmt = await getFormatter();
  const tr = (k: string, v?: Record<string, string | number>) => t(k as never, v as never);

  const { data: hs } = await db.from('households').select('id, name, timezone');
  const households = (hs ?? []) as Household[];
  const { data: ss } = await db.from('notification_settings').select('household_id, auto_send, monday_summary');
  const settings = new Map((ss ?? []).map((r) => [r.household_id as string, r as { auto_send: boolean; monday_summary: boolean }]));

  const out: RunResult = { households: households.length, monday: { sent: 0, skipped: 0 }, auto: { sent: 0, skipped: 0 } };

  const compose = async (h: Household, week: string, kind: 'plan' | 'monday' | 'auto', recipients: Recipient[], snapshot: Parameters<typeof buildPlanEmail>[0], link: string | null) => {
    const day = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
    const short = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { day: 'numeric', month: 'long', timeZone: 'UTC' });
    const weekLabel = tr('plan.weekRange', { from: short(week), to: short(ymdToString(addDays(parseYmd(week), 6))) });
    return recipients
      .filter((r) => r.email)
      .map((r) => ({ to: r.email!, ...buildPlanEmail(snapshot, r.name, tr, day, weekLabel, { kind, link }) }));
  };

  const build = async (h: Household, week: string, itemsFrom: string | null) => {
    const { data: ms } = await db.from('household_members').select('id, display_name, birth_year').eq('household_id', h.id);
    const items = itemsFrom ? await itemsOf(db, itemsFrom) : [];
    const events = await loadWeekEvents(db, h.id, parseYmd(week), h.timezone);
    const bills = await loadWeekBills(db, h.id, week);
    const chores = await loadWeekChores(db, h.id, week);
    return {
      items,
      events,
      ...buildSnapshots({
        household: h.name,
        weekStart: week,
        tz: h.timezone,
        items,
        events,
        bills,
        chores,
        members: (ms ?? []) as { id: string; display_name: string; birth_year: number | null }[],
        year: todayInTz(now, h.timezone).y,
        t: (k) => tr(k),
      }),
    };
  };

  for (const h of households) {
    const s = settings.get(h.id) ?? { auto_send: false, monday_summary: true };

    const mondayWeek = s.monday_summary ? mondaySummaryDue(now, h.timezone) : null;
    if (mondayWeek) {
      const { data: any } = await db.from('plan_sends').select('id').eq('household_id', h.id).limit(1);
      if (!any?.length || !(await claim(db, h.id, 'monday_summary', mondayWeek))) {
        out.monday.skipped++;
      } else {
        const { data: list } = await db.from('shopping_lists').select('id').eq('household_id', h.id).eq('week_start', mondayWeek).maybeSingle();
        const built = await build(h, mondayWeek, (list?.id as string | undefined) ?? null);
        if (built.events.length === 0 && built.full.cultural.length === 0) {
          out.monday.skipped++; // una semana vacía no merece un correo
        } else {
          const { data: rec } = await db.rpc('service_plan_recipients', { p_household: h.id });
          const mails = await compose(h, mondayWeek, 'monday', (rec ?? []) as Recipient[], built.full, await currentLinkUrl(db, h.id));
          const r = await send(mails);
          if (mails.length > 0 && r.sent.length === 0) {
            await release(db, h.id, 'monday_summary', mondayWeek); // nadie lo recibió: se reintenta en la siguiente corrida
            out.monday.skipped++;
          } else {
            out.monday.sent += r.sent.length;
            await track(db, h.id, 'monday_summary_sent', { recipients: r.sent.length, failed: r.failed.length, events: built.events.length });
          }
        }
      }
    }

    const autoWeek = s.auto_send ? autoSendDue(now, h.timezone) : null;
    if (autoWeek) {
      const { data: already } = await db.from('plan_sends').select('id').eq('household_id', h.id).eq('week_start', autoWeek).limit(1);
      const { data: list } = await db.from('shopping_lists').select('id').eq('household_id', h.id).eq('week_start', autoWeek).maybeSingle();
      const items = list ? await itemsOf(db, list.id as string) : [];
      // Nunca se manda solo si ya se envió a mano, o si la lista está vacía o ni siquiera se abrió.
      if (autoSendBlocker({ alreadySent: !!already?.length, hasList: !!list, itemCount: items.length }) || !(await claim(db, h.id, 'auto_plan', autoWeek))) {
        out.auto.skipped++;
      } else {
        const built = await build(h, autoWeek, list!.id as string);
        const { data: rec, error } = await db.rpc('service_record_plan_send', {
          p_household: h.id,
          p_week_start: autoWeek,
          p_snapshot: built.full,
          p_snapshot_public: built.scrubbed,
          p_auto: true,
        });
        if (error) {
          await release(db, h.id, 'auto_plan', autoWeek);
          out.auto.skipped++;
        } else {
          const mails = await compose(h, autoWeek, 'auto', (rec ?? []) as Recipient[], built.full, await currentLinkUrl(db, h.id));
          const r = await send(mails);
          out.auto.sent += r.sent.length;
          await track(db, h.id, 'auto_plan_sent', { recipients: r.sent.length, failed: r.failed.length, items: items.length, events: built.events.length });
        }
      }
    }
  }
  return out;
}
