export type YMD = { y: number; m: number; d: number };

/** Diferencia (ms) entre la hora local de `tz` y UTC en el instante `date`. */
function tzOffsetMs(date: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Convierte una fecha y hora locales de `tz` al instante UTC correspondiente. */
export function zonedTimeToUtc(ymd: YMD, hour: number, minute: number, tz: string): Date {
  const guess = Date.UTC(ymd.y, ymd.m - 1, ymd.d, hour, minute);
  let utc = guess - tzOffsetMs(new Date(guess), tz);
  // Segunda pasada por si el desfase cambia entre la estimación y el instante real.
  utc = guess - tzOffsetMs(new Date(utc), tz);
  return new Date(utc);
}

/** Fecha de hoy en `tz`. */
export function todayInTz(now: Date, tz: string): YMD {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(now)
    .split('-')
    .map(Number) as [number, number, number];
  return { y, m, d };
}

export function addDays(ymd: YMD, n: number): YMD {
  const dt = new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d + n));
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

/** 0 = domingo ... 6 = sábado */
export function weekday(ymd: YMD): number {
  return new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d)).getUTCDay();
}

export function ymdToString(ymd: YMD): string {
  return `${ymd.y}-${String(ymd.m).padStart(2, '0')}-${String(ymd.d).padStart(2, '0')}`;
}

export function parseYmd(s: string): YMD {
  const [y, m, d] = s.split('-').map(Number) as [number, number, number];
  return { y, m, d };
}
