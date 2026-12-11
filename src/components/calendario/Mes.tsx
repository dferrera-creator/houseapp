import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { Member } from '@/lib/household';
import { monthGrid } from '@/lib/calendario/grid';
import type { CulturalDate } from '@/lib/ritual/cultural';
import type { Occurrence } from '@/lib/ritual/week';
import { memberColor } from './colores';

/** Vista de mes tipo Google/Apple: cuadrícula de 7 columnas, chips de color y toque para abrir el día. */
export async function Mes({ y, m, events, members, today, cultural, tz }: {
  y: number; m: number; events: Occurrence[]; members: Member[]; today: string; cultural: CulturalDate[]; tz: string;
}) {
  const t = await getTranslations('calendar');
  const tcul = await getTranslations('cultural');
  const fmt = await getFormatter();
  const byId = new Map(members.map((x) => [x.id, x]));
  const weeks = monthGrid(y, m);
  const hm = (iso: string) => fmt.dateTime(new Date(iso), { hour: 'numeric', minute: '2-digit', timeZone: tz });
  const head = (i: number) => new Date(Date.UTC(2027, 0, 4 + i, 12)); // un lunes cualquiera
  const label = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

  return (
    <div className="mt-4 overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(20,32,30,.05),0_10px_28px_-14px_rgba(20,32,30,.18)]">
      <div className="grid grid-cols-7 border-b border-[#eef1ef] bg-papel/60">
        {Array.from({ length: 7 }, (_, i) => (
          <p key={i} className="py-2 text-center text-ayuda font-semibold text-niebla">
            <span className="md:hidden">{fmt.dateTime(head(i), { weekday: 'narrow', timeZone: 'UTC' })}</span>
            <span className="hidden capitalize md:inline">{fmt.dateTime(head(i), { weekday: 'short', timeZone: 'UTC' })}</span>
          </p>
        ))}
      </div>
      {weeks.map((week, wi) => (
        <div key={wi} className="grid grid-cols-7 border-b border-[#eef1ef] last:border-b-0">
          {week.map((cell) => {
            const evs = events.filter((e) => e.date === cell.date);
            const cul = cultural.filter((c) => c.date === cell.date);
            const isToday = cell.date === today;
            const day = Number(cell.date.slice(8));
            const shown = evs.slice(0, 3);
            const extra = evs.length - shown.length;
            return (
              <Link
                key={cell.date}
                href={`/calendario?vista=dia&fecha=${cell.date}`}
                aria-label={`${label(cell.date)}. ${t('eventCount', { count: evs.length })}`}
                aria-current={isToday ? 'date' : undefined}
                className={`flex min-h-16 min-w-0 flex-col gap-1 border-r border-[#eef1ef] p-1 last:border-r-0 hover:bg-agua/40 md:min-h-28 md:p-1.5 ${cell.inMonth ? '' : 'bg-papel/50'}`}
              >
                <span className={`inline-flex size-7 items-center justify-center self-center rounded-full text-sm font-semibold md:self-start ${isToday ? 'bg-pino text-papel' : cell.inMonth ? 'text-tinta' : 'text-niebla/70'}`}>
                  {day}
                </span>
                {/* Teléfono: puntos de color. Tableta y laptop: chips con título. */}
                <span className="flex flex-wrap justify-center gap-0.5 md:hidden" aria-hidden="true">
                  {[...cul.map(() => 'var(--cempasuchil)'), ...evs.map((e) => memberColor(e.member_id ? byId.get(e.member_id) : undefined).base)].slice(0, 4).map((c, i) => (
                    <span key={i} className="size-1.5 rounded-full" style={{ backgroundColor: c }} />
                  ))}
                </span>
                <span className="hidden min-w-0 flex-col gap-0.5 md:flex">
                  {cul.slice(0, 1).map((c) => (
                    <span key={c.id} className="truncate rounded-md bg-[#fdf0d8] px-1.5 py-0.5 text-ayuda font-semibold text-[#7a4f04]">{tcul(c.id)}</span>
                  ))}
                  {shown.map((e) => {
                    const col = memberColor(e.member_id ? byId.get(e.member_id) : undefined);
                    return (
                      <span key={`${e.id}-${e.date}`} className="truncate rounded-md border-l-[3px] px-1.5 py-0.5 text-ayuda font-semibold text-tinta" style={{ backgroundColor: col.soft, borderLeftColor: col.base }}>
                        {e.all_day ? '' : `${hm(e.startsAt)} `}{e.title}
                      </span>
                    );
                  })}
                  {extra > 0 && <span className="px-1.5 text-ayuda font-semibold text-niebla">{t('more', { count: extra })}</span>}
                </span>
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}
