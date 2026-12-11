import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { Button } from '@/components/ui';
import { createClient } from '@/lib/db/server';
import { getMyHousehold } from '@/lib/household';
import { addDays, todayInTz, ymdToString } from '@/lib/onboarding/time';
import { mondayOf } from '@/lib/ritual/week';
import { loadWeekChores } from '@/lib/tareas/data';
import { challengeProgress } from '@/lib/tareas/week';
import { desmarcarTarea, marcarTarea, sumarReto } from './actions';
import { CerrarRetoDialog, QuitarTareaDialog, RetoDialog, TareaDialog } from './TareaDialog';

export default async function TareasPage() {
  const { household, user } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');

  const t = await getTranslations('chores');
  const tc = await getTranslations('chores.challenge');
  const fmt = await getFormatter();
  const tz = household.timezone;
  const today = todayInTz(new Date(), tz);
  const todayStr = ymdToString(today);
  const monday = mondayOf(today);
  const week = ymdToString(monday);
  const canEdit = household.myRole !== 'staff';
  const supabase = await createClient();
  const occ = await loadWeekChores(supabase, household.id, week);
  const byId = new Map(household.members.map((m) => [m.id, m]));
  const people = household.members.map((m) => ({ id: m.id, name: m.display_name }));
  const dayLabel = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const short = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const days = Array.from({ length: 7 }, (_, i) => ymdToString(addDays(monday, i)));
  const doneCount = occ.filter((o) => o.done).length;

  const blank = { id: null, title: '', weekday: 1, member: '', weekly: true };

  // Reto (solo administración e integrantes).
  let challenge = null as { id: string; title: string; goal: number; ends_on: string } | null;
  let count = 0;
  let mineToday = false;
  if (canEdit) {
    const { data: ch } = await supabase.from('challenges').select('id, title, goal, ends_on').eq('household_id', household.id).is('closed_at', null).maybeSingle();
    challenge = (ch as typeof challenge) ?? null;
    if (challenge) {
      const { data: cks } = await supabase.from('challenge_checkins').select('member_id, day').eq('challenge_id', challenge.id);
      const rows = (cks ?? []) as { member_id: string; day: string }[];
      count = rows.length;
      const me = household.members.find((m) => m.user_id === user.id);
      mineToday = rows.some((r) => r.member_id === me?.id && r.day === todayStr);
    }
  }
  const prog = challenge ? challengeProgress(challenge.goal, count, challenge.ends_on, todayStr) : null;

  return (
    <AppShell signedIn current="tareas" role={household.myRole}>
      <h1 className="text-titulo-2">{t('title')}</h1>
      <p className="mt-2 text-niebla">{canEdit ? t('lead') : t('readOnly')}</p>
      <p className="mt-3 font-semibold">{t('weekOf', { from: short(days[0]!), to: short(days[6]!) })}</p>
      {occ.length > 0 && <p className="text-niebla" aria-live="polite">{t('progress', { done: doneCount, total: occ.length })}</p>}
      {canEdit && (
        <div className="mt-4">
          <TareaDialog initial={blank} members={people} week={week} trigger={t('add')} title={t('addTitle')} />
        </div>
      )}

      {occ.length === 0 ? (
        <p className="mt-6 text-niebla">{t('empty')}</p>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2 md:items-start">
          {days.map((d) => {
            const list = occ.filter((o) => o.date === d);
            if (list.length === 0) return null;
            return (
              <section key={d} aria-label={dayLabel(d)}>
                <h2 className="font-bold first-letter:uppercase">{dayLabel(d)}</h2>
                <ul className="mt-1 divide-y divide-niebla/30">
                  {list.map((o) => {
                    const who = o.member_id ? byId.get(o.member_id) : undefined;
                    return (
                      <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                        <span
                          aria-hidden="true"
                          className="size-3 shrink-0 rounded-full"
                          style={{ backgroundColor: who?.color_index ? `var(--integrante-${who.color_index})` : 'var(--niebla)' }}
                        />
                        <div className="min-w-40 flex-1">
                          <p className={`font-semibold ${o.done ? 'text-niebla line-through' : ''}`}>{o.title}</p>
                          <p className="text-ayuda text-niebla">
                            {[who ? who.display_name : t('everyone'), o.done ? t('done') : t('pending'), ...(o.recurrence === 'weekly' ? [t('repeats')] : [])].join(' · ')}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {o.done ? (
                            <form action={desmarcarTarea.bind(null, o.id, week)}>
                              <Button type="submit" variant="discreto" aria-label={t('undoAria', { title: o.title })}>{t('undo')}</Button>
                            </form>
                          ) : (
                            <form action={marcarTarea.bind(null, o.id, week)}>
                              <Button type="submit" variant="secundario" aria-label={t('markDoneAria', { title: o.title })}>{t('markDone')}</Button>
                            </form>
                          )}
                          {canEdit && (
                            <>
                              <TareaDialog
                                initial={{ id: o.id, title: o.title, weekday: o.weekday, member: o.member_id ?? '', weekly: o.recurrence === 'weekly' }}
                                members={people}
                                week={week}
                                trigger={t('edit')}
                                triggerLabel={t('editAria', { title: o.title })}
                                title={t('editTitle', { title: o.title })}
                              />
                              <QuitarTareaDialog id={o.id} title={o.title} />
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {canEdit && (
        <section aria-labelledby="reto" className="mt-10">
          <h2 id="reto" className="text-titulo-3">{tc('title')}</h2>
          <p className="mt-1 text-niebla">{tc('lead')}</p>
          {!challenge || !prog ? (
            <>
              <p className="mt-3 text-niebla">{tc('none')}</p>
              <div className="mt-3"><RetoDialog minDate={todayStr} /></div>
            </>
          ) : (
            <div className="mt-3 rounded-base border border-niebla/40 bg-white p-4">
              <p className="font-semibold">{challenge.title}</p>
              <div
                role="progressbar"
                aria-label={tc('progressLabel', { title: challenge.title })}
                aria-valuemin={0}
                aria-valuemax={prog.goal}
                aria-valuenow={Math.min(prog.count, prog.goal)}
                className="mt-2 h-3 w-full overflow-hidden rounded-full bg-agua"
              >
                <div className="h-full bg-nopal" style={{ width: `${prog.pct}%` }} />
              </div>
              <p className="mt-2">{tc('progress', { count: prog.count, goal: prog.goal })}</p>
              <p className="text-niebla">
                {prog.ended ? tc('ended', { date: short(challenge.ends_on) }) : tc('daysLeft', { count: prog.daysLeft })}
              </p>
              {prog.reached && <p className="mt-1 font-semibold text-nopal">{tc('reached')}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {!prog.ended && (mineToday ? (
                  <p className="text-niebla">{tc('added')}</p>
                ) : (
                  <form action={sumarReto.bind(null, challenge.id)}>
                    <Button type="submit" variant="secundario">{tc('add')}</Button>
                  </form>
                ))}
                <CerrarRetoDialog id={challenge.id} title={challenge.title} />
              </div>
            </div>
          )}
        </section>
      )}
    </AppShell>
  );
}
