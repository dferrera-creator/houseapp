import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { CalendarioSemana } from '@/components/CalendarioSemana';
import { Horas } from '@/components/calendario/Horas';
import { Mes } from '@/components/calendario/Mes';
import { Icon, PageHeader } from '@/components/ui';
import { monthGrid, parseDate, shiftDate, type Vista } from '@/lib/calendario/grid';
import { createClient } from '@/lib/db/server';
import { getMyHousehold } from '@/lib/household';
import { addDays, parseYmd, todayInTz, ymdToString } from '@/lib/onboarding/time';
import { culturalForWeek } from '@/lib/ritual/cultural';
import { loadRangeEvents, loadWeekEvents } from '@/lib/ritual/data';
import { mondayOf, ymdKey } from '@/lib/ritual/week';
import { EventoDialog } from './EventoDialog';

export default async function CalendarioPage({ searchParams }: { searchParams: Promise<{ vista?: string; fecha?: string; culturales?: string }> }) {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');

  const t = await getTranslations('calendar');
  const fmt = await getFormatter();
  const sp = await searchParams;
  const vista: Vista = sp.vista === 'semana' || sp.vista === 'dia' ? sp.vista : 'mes';
  const showCultural = sp.culturales !== 'no';
  const tz = household.timezone;
  const today = todayInTz(new Date(), tz);
  const todayKey = ymdToString(today);
  const ref = parseDate(sp.fecha) ?? today;
  const refKey = ymdToString(ref);
  const canEdit = household.myRole !== 'staff';
  const supabase = await createClient();
  const people = household.members;
  const q = (v: Vista, d: string) => `/calendario?vista=${v}&fecha=${d}${showCultural ? '' : '&culturales=no'}`;

  const notOnboarded = household.onboarded === false;
  const monday = mondayOf(ref);
  const grid = monthGrid(ref.y, ref.m);
  const gridStart = parseYmd(grid[0]![0]!.date);

  let body: React.ReactNode;
  let title: string;
  const cultFor = (start: typeof monday) => (showCultural ? culturalForWeek(start) : []);
  if (vista === 'mes') {
    const events = notOnboarded ? [] : await loadRangeEvents(supabase, household.id, gridStart, grid.length, tz);
    const cultural = showCultural ? grid.flatMap((_, i) => culturalForWeek(addDays(gridStart, 7 * i))) : [];
    title = fmt.dateTime(new Date(Date.UTC(ref.y, ref.m - 1, 15)), { month: 'long', year: 'numeric', timeZone: 'UTC' });
    body = <Mes y={ref.y} m={ref.m} events={events} members={people} today={todayKey} cultural={cultural} tz={tz} />;
  } else if (vista === 'semana') {
    const events = notOnboarded ? [] : await loadWeekEvents(supabase, household.id, monday, tz);
    const f = (d: typeof monday) => fmt.dateTime(new Date(`${ymdKey(d)}T12:00:00Z`), { day: 'numeric', month: 'long', timeZone: 'UTC' });
    title = t('weekOf', { from: f(monday), to: f(addDays(monday, 6)) });
    const nowMin = (() => {
      const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number);
      return h! * 60 + m!;
    })();
    body = (
      <>
        <Horas start={monday} events={events} members={people} today={todayKey} nowMinutes={nowMin} cultural={cultFor(monday)} tz={tz} />
        <div className="md:hidden">
          <CalendarioSemana start={monday} events={events} members={people} tz={tz} canEdit={canEdit} today={today} cultural={cultFor(monday)} showAdd={false} />
        </div>
      </>
    );
  } else {
    const events = notOnboarded ? [] : await loadWeekEvents(supabase, household.id, monday, tz);
    title = fmt.dateTime(new Date(`${refKey}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
    body = <CalendarioSemana start={monday} events={events} members={people} tz={tz} canEdit={canEdit} today={today} cultural={cultFor(monday)} onlyDay={refKey} showAdd={false} />;
  }

  const prev = ymdToString(shiftDate(ref, vista, -1));
  const next = ymdToString(shiftDate(ref, vista, 1));
  const round = 'inline-flex size-11 items-center justify-center rounded-full bg-white shadow';

  return (
    <AppShell signedIn current="calendario" role={household.myRole}>
      <PageHeader
        title={t('title')}
        lead={canEdit ? t('lead') : t('readOnly')}
        icon="calendar"
        tint="azul"
        action={canEdit ? (
          <EventoDialog
            trigger={t('add')}
            title={t('addTitle')}
            members={people.map((m) => ({ id: m.id, name: m.display_name }))}
            variant="accion"
            initial={{ id: null, title: '', date: refKey, start: '09:00', end: '', allDay: false, member: '', weekly: false }}
          />
        ) : undefined}
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={q(vista, prev)} aria-label={t(`navPrev.${vista}`)} className={round}><Icon name="chevronLeft" size={20} /></Link>
          <Link href={q(vista, todayKey)} className="inline-flex min-h-11 items-center rounded-full bg-white px-4 font-semibold text-pino shadow">{t('todayBtn')}</Link>
          <Link href={q(vista, next)} aria-label={t(`navNext.${vista}`)} className={round}><Icon name="chevronRight" size={20} /></Link>
        </div>
        <nav aria-label={t('views.label')} className="flex gap-1 rounded-xl bg-[#eef1ef] p-1">
          {(['mes', 'semana', 'dia'] as const).map((v) => (
            <Link
              key={v}
              href={q(v, refKey)}
              aria-current={vista === v ? 'page' : undefined}
              className={`flex min-h-11 items-center justify-center rounded-lg px-4 font-semibold ${vista === v ? 'bg-white text-pino shadow' : 'text-niebla'}`}
            >
              {t(`views.${v}`)}
            </Link>
          ))}
        </nav>
      </div>
      <p className="mt-4 text-titulo-3 font-bold first-letter:uppercase" aria-live="polite">{title}</p>
      <p className="mt-1">
        <Link className="inline-flex min-h-11 items-center font-semibold text-pino hover:underline" href={`/calendario?vista=${vista}&fecha=${refKey}${showCultural ? '&culturales=no' : ''}`}>
          {showCultural ? t('culturalHide') : t('culturalShow')}
        </Link>
      </p>
      {body}
    </AppShell>
  );
}
