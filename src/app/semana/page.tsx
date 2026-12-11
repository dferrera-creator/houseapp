import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { MembersPanel } from '@/components/MembersPanel';
import { SubmitButton } from '@/components/ui';
import { getMyHousehold } from '@/lib/household';
import { createClient } from '@/lib/db/server';
import { AgregarArticulo } from './AgregarArticulo';
import { MoverDialog } from './MoverDialog';
import { quitarArticulo, quitarEvento } from './actions';

const STORES = ['tianguis', 'super'] as const;

function localParts(iso: string, tz: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((p) => p.type === t)!.value;
  return { date: `${g('year')}-${g('month')}-${g('day')}`, time: `${g('hour')}:${g('minute')}` };
}

export default async function SemanaPage() {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');

  const t = await getTranslations('week');
  const ts = await getTranslations('stores');
  const tcat = await getTranslations('categories');
  const fmt = await getFormatter();

  if (household.onboarded === false) {
    return (
      <AppShell signedIn current="plan" role={household.myRole}>
        <h1 className="text-titulo-2">{t('title')}</h1>
        <p className="mt-4">{t('waiting')}</p>
      </AppShell>
    );
  }

  const canEdit = household.myRole !== 'staff';
  const supabase = await createClient();
  const { data: list } = await supabase
    .from('shopping_lists')
    .select('id')
    .eq('household_id', household.id)
    .order('week_start', { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data: items } = list
    ? await supabase
        .from('shopping_items')
        .select('id, name, quantity, category, store, position')
        .eq('list_id', list.id)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true })
    : { data: [] };
  const { data: events } = await supabase
    .from('events')
    .select('id, title, starts_at, ends_at, member_id')
    .eq('household_id', household.id)
    .order('starts_at', { ascending: true });

  const tz = household.timezone;
  const memberById = new Map(household.members.map((m) => [m.id, m]));
  const byDay = new Map<string, NonNullable<typeof events>>();
  for (const e of events ?? []) {
    const { date } = localParts(e.starts_at, tz);
    byDay.set(date, [...(byDay.get(date) ?? []), e]);
  }
  const hm = (iso: string) => fmt.dateTime(new Date(iso), { hour: 'numeric', minute: '2-digit', timeZone: tz });

  return (
    <AppShell signedIn current="plan" role={household.myRole}>
      <h1 className="text-titulo-2">{t('title')}</h1>
      <p className="mt-2 text-niebla">{t('lead')}</p>

      <section aria-labelledby="eventos" className="mt-10">
        <h2 id="eventos" className="text-titulo-3">
          {t('eventsTitle')}
        </h2>
        {byDay.size === 0 && <p className="mt-3 text-niebla">{t('noEvents')}</p>}
        <div className="mt-4 flex flex-col gap-6">
          {[...byDay.entries()].map(([date, list]) => (
            <div key={date}>
              <h3 className="font-semibold text-pino">
                {fmt.dateTime(new Date(`${date}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}
              </h3>
              <ul className="mt-1 divide-y divide-niebla/30">
                {list.map((e) => {
                  const who = e.member_id ? memberById.get(e.member_id) : undefined;
                  const p = localParts(e.starts_at, tz);
                  return (
                    <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                      <span
                        aria-hidden="true"
                        className="size-3 shrink-0 rounded-full"
                        style={{ backgroundColor: who?.color_index ? `var(--integrante-${who.color_index})` : 'var(--niebla)' }}
                      />
                      <div className="min-w-48 flex-1">
                        <p className="font-semibold">{e.title}</p>
                        <p className="text-ayuda text-niebla">
                          {hm(e.starts_at)}
                          {e.ends_at ? ` – ${hm(e.ends_at)}` : ''}
                        </p>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1">
                          <MoverDialog eventId={e.id} title={e.title} date={p.date} time={p.time} />
                          <form action={quitarEvento.bind(null, e.id)}>
                            <SubmitButton variant="discreto" aria-label={t('removeEvent', { title: e.title })}>
                              {t('remove')}
                            </SubmitButton>
                          </form>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="lista" className="mt-12">
        <h2 id="lista" className="text-titulo-3">
          {t('listTitle')}
        </h2>
        {(items ?? []).length === 0 && <p className="mt-3 text-niebla">{t('emptyList')}</p>}
        {STORES.map((store) => {
          const inStore = (items ?? []).filter((i) => i.store === store);
          if (inStore.length === 0) return null;
          const cats = [...new Set(inStore.map((i) => i.category))];
          return (
            <div key={store} className="mt-6">
              <h3 className="rounded-base bg-agua px-3 py-2 font-bold text-pino">{ts(store)}</h3>
              {cats.map((c) => (
                <div key={c} className="mt-3">
                  <h4 className="text-ayuda font-semibold text-niebla">{tcat.has(c) ? tcat(c) : c}</h4>
                  <ul className="divide-y divide-niebla/30">
                    {inStore
                      .filter((i) => i.category === c)
                      .map((i) => (
                        <li key={i.id} className="flex flex-wrap items-center gap-x-3 py-1">
                          <span className="min-w-40 flex-1">
                            {i.name}
                            {i.quantity && <span className="ms-2 text-niebla">{i.quantity}</span>}
                          </span>
                          {canEdit && (
                            <form action={quitarArticulo.bind(null, i.id)}>
                              <SubmitButton variant="discreto" aria-label={t('removeItem', { name: i.name })}>
                                {t('remove')}
                              </SubmitButton>
                            </form>
                          )}
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          );
        })}
        {canEdit && list && <AgregarArticulo />}
      </section>

      <section aria-labelledby="integrantes" className="mt-12">
        <h2 id="integrantes" className="text-titulo-3">
          {t('membersTitle')}
        </h2>
        <MembersPanel household={household} lead={t('membersLead')} />
      </section>
    </AppShell>
  );
}
