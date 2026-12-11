import { getFormatter, getTranslations } from 'next-intl/server';
import { EventoDialog, QuitarEventoDialog } from '@/app/calendario/EventoDialog';
import type { Member } from '@/lib/household';
import type { CulturalDate } from '@/lib/ritual/cultural';
import { weekDays, ymdKey, type Occurrence, type YMD } from '@/lib/ritual/week';

/** Siete días con sus eventos, en color por integrante. Lo usan /calendario y el plan del domingo. */
export async function CalendarioSemana({
  start,
  events,
  members,
  tz,
  canEdit,
  today,
  cultural = [],
  onlyDay,
  showAdd = true,
}: {
  start: YMD;
  events: Occurrence[];
  members: Member[];
  tz: string;
  canEdit: boolean;
  today: YMD;
  cultural?: CulturalDate[];
  /** Si se da, solo se muestra ese día (vista de día). */
  onlyDay?: string;
  /** El botón de agregar vive en el encabezado de /calendario. */
  showAdd?: boolean;
}) {
  const t = await getTranslations('calendar');
  const tcul = await getTranslations('cultural');
  const fmt = await getFormatter();
  const byId = new Map(members.map((m) => [m.id, m]));
  const people = members.map((m) => ({ id: m.id, name: m.display_name }));
  const hm = (iso: string) => fmt.dateTime(new Date(iso), { hour: 'numeric', minute: '2-digit', timeZone: tz });
  const hhmm = (iso: string) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
  const days = weekDays(start).filter((d) => !onlyDay || ymdKey(d) === onlyDay);
  const noEvents = events.length === 0 && cultural.length === 0;
  const single = Boolean(onlyDay);

  return (
    <div>
      {noEvents && <p className="mt-3 rounded-2xl bg-agua px-4 py-3">{t(single ? 'dayEmpty' : 'noEvents')}</p>}
      <div className={`mt-4 grid gap-5 md:items-start ${single ? '' : 'md:grid-cols-2 xl:grid-cols-3'}`}>
        {days.map((day) => {
          const key = ymdKey(day);
          const list = events.filter((e) => e.date === key);
          const isToday = key === ymdKey(today);
          return (
            <section key={key} aria-label={key}>
              <h3 className={`font-semibold ${isToday ? 'text-pino' : 'text-tinta'}`}>
                {fmt.dateTime(new Date(`${key}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}
              </h3>
              {cultural
                .filter((c) => c.date === key)
                .map((c) => (
                  <p key={c.id} className="text-ayuda text-pino">
                    <span className="font-semibold">{tcul(c.id)}</span>
                    <span className="text-niebla">{` · ${t('culturalTag')}`}</span>
                  </p>
                ))}
              {list.length === 0 ? (
                <p className="text-ayuda text-niebla">{t('freeDay')}</p>
              ) : (
                <ul className="divide-y divide-niebla/30">
                  {list.map((e) => {
                    const who = e.member_id ? byId.get(e.member_id) : undefined;
                    return (
                      <li key={`${e.id}-${e.date}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                        <span
                          aria-hidden="true"
                          className="size-3 shrink-0 rounded-full"
                          style={{ backgroundColor: who?.color_index ? `var(--integrante-${who.color_index})` : 'var(--niebla)' }}
                        />
                        <div className="min-w-48 flex-1">
                          <p className="font-semibold">{e.title}</p>
                          <p className="text-ayuda text-niebla">
                            {[
                              e.all_day ? t('allDay') : `${hm(e.startsAt)}${e.endsAt ? ` – ${hm(e.endsAt)}` : ''}`,
                              who ? who.display_name : t('everyone'),
                              ...(e.recurrence === 'weekly' ? [t('repeats')] : []),
                            ].join(' · ')}
                          </p>
                        </div>
                        {canEdit && (
                          <div className="flex items-center gap-1">
                            <EventoDialog
                              variant="discreto"
                              trigger={t('edit')}
                              triggerLabel={t('editAria', { title: e.title })}
                              title={t('editTitle', { title: e.title })}
                              members={people}
                              initial={{
                                id: e.id,
                                title: e.title,
                                date: ymdOf(e.starts_at, tz),
                                start: e.all_day ? '' : hhmm(e.starts_at),
                                end: e.ends_at && !e.all_day ? hhmm(e.ends_at) : '',
                                allDay: e.all_day,
                                member: e.member_id ?? '',
                                weekly: e.recurrence === 'weekly',
                              }}
                            />
                            <QuitarEventoDialog id={e.id} title={e.title} weekly={e.recurrence === 'weekly'} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      {canEdit && showAdd && (
        <div className="mt-6">
          <EventoDialog
            trigger={t('add')}
            title={t('addTitle')}
            members={people}
            initial={{ id: null, title: '', date: ymdKey(ymdKey(today) >= ymdKey(start) ? today : start), start: '09:00', end: '', allDay: false, member: '', weekly: false }}
          />
        </div>
      )}
    </div>
  );
}

function ymdOf(iso: string, tz: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
}
