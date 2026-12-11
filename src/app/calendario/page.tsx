import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { CalendarioSemana } from '@/components/CalendarioSemana';
import { getMyHousehold } from '@/lib/household';
import { addDays, parseYmd, todayInTz } from '@/lib/onboarding/time';
import { culturalForWeek } from '@/lib/ritual/cultural';
import { loadWeekEvents } from '@/lib/ritual/data';
import { mondayOf, ymdKey } from '@/lib/ritual/week';
import { createClient } from '@/lib/db/server';

export default async function CalendarioPage({ searchParams }: { searchParams: Promise<{ desde?: string; culturales?: string }> }) {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');

  const t = await getTranslations('calendar');
  const fmt = await getFormatter();
  const { desde, culturales } = await searchParams;
  const showCultural = culturales !== 'no';
  const tz = household.timezone;
  const today = todayInTz(new Date(), tz);
  const start = mondayOf(desde && /^\d{4}-\d{2}-\d{2}$/.test(desde) ? parseYmd(desde) : today);
  const canEdit = household.myRole !== 'staff';
  const supabase = await createClient();
  const events = household.onboarded === false ? [] : await loadWeekEvents(supabase, household.id, start, tz);
  const label = (d: typeof start) => fmt.dateTime(new Date(`${ymdKey(d)}T12:00:00Z`), { day: 'numeric', month: 'long', timeZone: 'UTC' });

  return (
    <AppShell signedIn current="calendario" role={household.myRole}>
      <h1 className="text-titulo-2">{t('title')}</h1>
      <p className="mt-2 text-niebla">{canEdit ? t('lead') : t('readOnly')}</p>
      <nav aria-label={t('weekOf', { from: label(start), to: label(addDays(start, 6)) })} className="mt-4 flex flex-wrap items-center gap-2">
        <Link className="inline-flex min-h-11 items-center rounded-base border-2 border-pino px-3 font-semibold text-pino" href={`/calendario?desde=${ymdKey(addDays(start, -7))}${showCultural ? '' : '&culturales=no'}`}>
          {t('prev')}
        </Link>
        <Link className="inline-flex min-h-11 items-center rounded-base px-3 font-semibold text-pino underline" href="/calendario">
          {t('today')}
        </Link>
        <Link className="inline-flex min-h-11 items-center rounded-base border-2 border-pino px-3 font-semibold text-pino" href={`/calendario?desde=${ymdKey(addDays(start, 7))}${showCultural ? '' : '&culturales=no'}`}>
          {t('next')}
        </Link>
      </nav>
      <p className="mt-3 font-semibold" aria-live="polite">
        {t('weekOf', { from: label(start), to: label(addDays(start, 6)) })}
      </p>
      <p className="mt-1">
        <Link
          className="inline-flex min-h-11 items-center font-semibold text-pino underline"
          href={`/calendario?desde=${ymdKey(start)}${showCultural ? '&culturales=no' : ''}`}
        >
          {showCultural ? t('culturalHide') : t('culturalShow')}
        </Link>
      </p>
      <CalendarioSemana
        start={start}
        events={events}
        members={household.members}
        tz={tz}
        canEdit={canEdit}
        today={today}
        cultural={showCultural ? culturalForWeek(start) : []}
      />
    </AppShell>
  );
}
