import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { Racha } from '@/components/Racha';
import { CalendarioSemana } from '@/components/CalendarioSemana';
import { ListaSemana } from '@/components/ListaSemana';
import { getMyHousehold } from '@/lib/household';
import { addDays, todayInTz } from '@/lib/onboarding/time';
import { culturalForWeek } from '@/lib/ritual/cultural';
import { itemsOf, loadWeekEvents, planList, sentWeeks } from '@/lib/ritual/data';
import { computeStreak } from '@/lib/ritual/streak';
import { planTargetWeek, ymdKey } from '@/lib/ritual/week';
import { createClient } from '@/lib/db/server';
import { destinatarios, } from './actions';
import { activeLink } from '@/lib/share/link';
import { AjustesAvisos } from './AjustesAvisos';
import { EnlaceCompartido } from './EnlaceCompartido';
import { EnviarPlan } from './EnviarPlan';
import { InicioRitual } from './InicioRitual';

const TOTAL = 3;
const primary =
  'inline-flex min-h-11 items-center rounded-base bg-cempasuchil px-5 py-2 font-semibold text-tinta hover:brightness-95';

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ paso?: string }> }) {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');
  if (household.myRole === 'staff') redirect('/lista');

  const t = await getTranslations('plan');
  const fmt = await getFormatter();
  const { paso } = await searchParams;
  const step = Math.min(TOTAL, Math.max(1, Number(paso) || 1));
  const tz = household.timezone;
  const today = todayInTz(new Date(), tz);
  const target = planTargetWeek(today);
  const supabase = await createClient();
  const list = await planList(supabase, tz);
  if (household.onboarded === false || !list) redirect('/lista');
  const items = await itemsOf(supabase, list.id);
  const events = await loadWeekEvents(supabase, household.id, target, tz);
  const label = (d: typeof target) => fmt.dateTime(new Date(`${ymdKey(d)}T12:00:00Z`), { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const weekLabel = t('weekOf', { from: label(target), to: label(addDays(target, 6)) });
  const titles = [t('steps.list'), t('steps.calendar'), t('steps.send')];
  const isAdmin = household.myRole === 'admin';
  const sent = step === 3 ? await sentWeeks(supabase, household.id) : [];

  return (
    <AppShell signedIn current="plan" role={household.myRole}>
      <InicioRitual active={step === 1} />
      <p className="text-ayuda text-niebla" id="progreso">
        {`${t('title')} · ${t('progress', { step, total: TOTAL })}`}
      </p>
      <div className="mt-2 flex gap-1.5" aria-hidden="true">
        {Array.from({ length: TOTAL }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? 'bg-pino' : 'bg-agua'}`} />
        ))}
      </div>
      <h1 className="mt-4 text-titulo-2" aria-describedby="progreso">
        {titles[step - 1]}
      </h1>
      <p className="mt-2 font-semibold">{weekLabel}</p>

      {step === 1 && (
        <>
          <p className="mt-2 text-niebla">{t('listLead')}</p>
          <ListaSemana listId={list.id} items={items} canEdit />
          <p className="mt-6">
            <Link href="/despensa" className="font-semibold text-pino underline">
              {(await getTranslations('list'))('toPantry')}
            </Link>
          </p>
        </>
      )}

      {step === 2 && (
        <>
          <p className="mt-2 text-niebla">{t('calendarLead')}</p>
          <CalendarioSemana start={target} events={events} members={household.members} tz={tz} canEdit today={today} cultural={culturalForWeek(target)} />
        </>
      )}

      {step === 3 && (
        <>
          <p className="mt-2 text-niebla">{t('sendLead')}</p>
          <ul className="mt-4 list-disc ps-6">
            <li>{t('summaryList', { n: items.length })}</li>
            <li>{t('summaryEvents', { n: events.length })}</li>
          </ul>
          <Racha streak={computeStreak(sent, today)} />
          {isAdmin ? (
            <>
              <EnviarPlan weekStart={ymdKey(target)} {...(await destinatarios())} />
              <EnlaceCompartidoServidor />
              {sent.length > 0 && <AvisosServidor />}
            </>
          ) : (
            <p className="mt-6 text-niebla">{t('onlyAdmin')}</p>
          )}
        </>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-4">
        {step < TOTAL && (
          <Link href={`/plan?paso=${step + 1}`} className={primary}>
            {t('continue')}
          </Link>
        )}
        {step > 1 && (
          <Link href={`/plan?paso=${step - 1}`} className="inline-flex min-h-11 items-center px-3 font-semibold text-pino underline">
            {t('back')}
          </Link>
        )}
      </div>
    </AppShell>
  );
}

async function EnlaceCompartidoServidor() {
  const link = await activeLink(await createClient());
  return <EnlaceCompartido url={link?.url ?? null} showKids={link?.showKids ?? false} />;
}

async function AvisosServidor() {
  const { data } = await (await createClient()).from('notification_settings').select('auto_send, monday_summary').maybeSingle();
  return <AjustesAvisos autoSend={data?.auto_send ?? false} mondaySummary={data?.monday_summary ?? true} />;
}
