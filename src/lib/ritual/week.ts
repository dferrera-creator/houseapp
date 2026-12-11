import { addDays, todayInTz, weekday, zonedTimeToUtc, type YMD } from '@/lib/onboarding/time';

export type { YMD };

/** Lunes de la semana que contiene `d`. */
export function mondayOf(d: YMD): YMD {
  const wd = weekday(d); // 0 = domingo
  return addDays(d, wd === 0 ? -6 : 1 - wd);
}

/** Semana que se planea: el lunes siguiente (hoy, si hoy es lunes). */
export function planTargetWeek(today: YMD): YMD {
  return weekday(today) === 1 ? today : addDays(mondayOf(today), 7);
}

export function weekDays(start: YMD): YMD[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export type EventRow = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  member_id: string | null;
  recurrence: 'none' | 'weekly';
};

export type Occurrence = EventRow & { date: string; startsAt: string; endsAt: string | null };

const ymdKey = (d: YMD) => `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;

function localParts(date: Date, tz: string) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date);
  const g = (t: string) => Number(p.find((x) => x.type === t)!.value);
  return { ymd: { y: g('year'), m: g('month'), d: g('day') } as YMD, hour: g('hour'), minute: g('minute') };
}

/**
 * Eventos de los 7 días que empiezan en `start` (hora local de `tz`). Los eventos semanales
 * aparecen cada semana, a partir de su primer día, a la misma hora local.
 */
export function eventsForWeek(events: EventRow[], start: YMD, tz: string): Occurrence[] {
  const days = weekDays(start);
  const out: Occurrence[] = [];
  for (const e of events) {
    const first = new Date(e.starts_at);
    const { ymd: firstDay, hour, minute } = localParts(first, tz);
    const durationMs = e.ends_at ? new Date(e.ends_at).getTime() - first.getTime() : null;
    for (const day of days) {
      const key = ymdKey(day);
      let startsAt: Date | null = null;
      if (key === ymdKey(firstDay)) startsAt = first;
      else if (
        e.recurrence === 'weekly' &&
        key > ymdKey(firstDay) &&
        weekday(day) === weekday(firstDay)
      ) {
        startsAt = zonedTimeToUtc(day, hour, minute, tz);
      }
      if (!startsAt) continue;
      out.push({
        ...e,
        date: key,
        startsAt: startsAt.toISOString(),
        endsAt: durationMs === null ? null : new Date(startsAt.getTime() + durationMs).toISOString(),
      });
    }
  }
  return out.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Rango UTC [desde, hasta) de los 7 días que empiezan en `start`, para consultar la base. */
export function weekRangeUtc(start: YMD, tz: string) {
  return {
    from: zonedTimeToUtc(start, 0, 0, tz).toISOString(),
    to: zonedTimeToUtc(addDays(start, 7), 0, 0, tz).toISOString(),
  };
}

export { todayInTz, ymdKey };
