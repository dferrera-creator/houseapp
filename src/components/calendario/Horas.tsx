import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { Member } from '@/lib/household';
import { layoutDay } from '@/lib/calendario/grid';
import type { CulturalDate } from '@/lib/ritual/cultural';
import { weekDays, ymdKey, type Occurrence, type YMD } from '@/lib/ritual/week';
import { memberColor } from './colores';

const FROM = 6; // la cuadrícula muestra de 6:00 a 22:00; lo que cae fuera se pega al borde
const TO = 22;
const ROW = 52; // px por hora

/** Vista de semana con horas (como Google Calendar): columnas por día, bloques por hora y línea de "ahora". */
export async function Horas({ start, events, members, today, nowMinutes, cultural, tz }: {
  start: YMD; events: Occurrence[]; members: Member[]; today: string; nowMinutes: number; cultural: CulturalDate[]; tz: string;
}) {
  const t = await getTranslations('calendar');
  const tcul = await getTranslations('cultural');
  const fmt = await getFormatter();
  const byId = new Map(members.map((x) => [x.id, x]));
  const days = weekDays(start);
  const total = (TO - FROM) * 60;
  const hm = (iso: string) => fmt.dateTime(new Date(iso), { hour: 'numeric', minute: '2-digit', timeZone: tz });
  const mins = (iso: string) => {
    const [h, mi] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)).split(':').map(Number);
    return h! * 60 + mi!;
  };
  const pct = (min: number) => `${(Math.min(Math.max(min - FROM * 60, 0), total) / total) * 100}%`;
  const hours = Array.from({ length: TO - FROM }, (_, i) => FROM + i);

  return (
    <div className="mt-4 hidden overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(20,32,30,.05),0_10px_28px_-14px_rgba(20,32,30,.18)] md:block">
      <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] border-b border-[#eef1ef]">
        <div />
        {days.map((d) => {
          const key = ymdKey(d);
          const isToday = key === today;
          const allDay = events.filter((e) => e.date === key && e.all_day);
          const cul = cultural.filter((c) => c.date === key);
          return (
            <div key={key} className="min-w-0 border-l border-[#eef1ef] p-1.5">
              <Link href={`/calendario?vista=dia&fecha=${key}`} className="flex flex-col items-center rounded-lg py-1 hover:bg-agua/40" aria-label={fmt.dateTime(new Date(`${key}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}>
                <span className="text-ayuda font-semibold capitalize text-niebla">{fmt.dateTime(new Date(`${key}T12:00:00Z`), { weekday: 'short', timeZone: 'UTC' })}</span>
                <span className={`inline-flex size-9 items-center justify-center rounded-full text-lg font-bold ${isToday ? 'bg-pino text-papel' : ''}`}>{d.d}</span>
              </Link>
              <div className="mt-1 flex flex-col gap-0.5">
                {cul.slice(0, 1).map((c) => <span key={c.id} className="truncate rounded-md bg-[#fdf0d8] px-1.5 py-0.5 text-ayuda font-semibold text-[#7a4f04]">{tcul(c.id)}</span>)}
                {allDay.map((e) => {
                  const col = memberColor(e.member_id ? byId.get(e.member_id) : undefined);
                  return <span key={e.id} className="truncate rounded-md border-l-[3px] px-1.5 py-0.5 text-ayuda font-semibold" style={{ backgroundColor: col.soft, borderLeftColor: col.base }}>{e.title}</span>;
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]">
        <div className="relative" style={{ height: (TO - FROM) * ROW }}>
          {hours.map((h, i) => (
            <span key={h} className="absolute right-2 -translate-y-1/2 text-ayuda text-niebla" style={{ top: i * ROW, display: i === 0 ? 'none' : undefined }}>
              {fmt.dateTime(new Date(Date.UTC(2027, 0, 4, h)), { hour: 'numeric', timeZone: 'UTC' })}
            </span>
          ))}
        </div>
        {days.map((d) => {
          const key = ymdKey(d);
          const blocks = layoutDay(events.filter((e) => e.date === key && !e.all_day).map((e) => ({ item: e, startMin: mins(e.startsAt), endMin: e.endsAt ? mins(e.endsAt) : null })));
          return (
            <div key={key} className="relative min-w-0 border-l border-[#eef1ef]" style={{ height: (TO - FROM) * ROW }}>
              {hours.map((h, i) => <div key={h} className="absolute inset-x-0 border-t border-[#eef1ef]" style={{ top: i * ROW }} />)}
              {key === today && nowMinutes >= FROM * 60 && nowMinutes <= TO * 60 && (
                <div aria-hidden="true" className="absolute inset-x-0 z-10 flex items-center" style={{ top: pct(nowMinutes) }}>
                  <span className="-ms-1 size-2.5 rounded-full bg-jamaica" />
                  <span className="h-0.5 flex-1 bg-jamaica" />
                </div>
              )}
              {blocks.map((b) => {
                const col = memberColor(b.item.member_id ? byId.get(b.item.member_id) : undefined);
                const top = Math.max(b.startMin, FROM * 60);
                const end = Math.min(Math.max(b.endMin, top + 30), TO * 60 + 30);
                return (
                  <Link
                    key={`${b.item.id}-${key}`}
                    href={`/calendario?vista=dia&fecha=${key}`}
                    className="absolute overflow-hidden rounded-lg border-l-4 px-1.5 py-1 text-ayuda leading-tight hover:brightness-95"
                    style={{
                      top: pct(top), height: `calc(${((end - top) / total) * 100}% - 2px)`, minHeight: 22,
                      left: `calc(${(b.lane / b.lanes) * 100}% + 2px)`, width: `calc(${100 / b.lanes}% - 4px)`,
                      backgroundColor: col.soft, borderLeftColor: col.base,
                    }}
                  >
                    <span className="block truncate font-bold text-tinta">{b.item.title}</span>
                    <span className="block truncate text-niebla">{hm(b.item.startsAt)}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
      <p className="sr-only">{t('gridNote')}</p>
    </div>
  );
}
