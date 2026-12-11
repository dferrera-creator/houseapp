import { todayInTz, weekday, ymdToString } from '@/lib/onboarding/time';
import { planTargetWeek } from '@/lib/ritual/week';

export const MONDAY_SUMMARY_HOUR = 8;
export const AUTO_SEND_HOUR = 20;

function localHour(now: Date, tz: string): number {
  const h = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', hour: 'numeric' }).format(now);
  return Number(h);
}

/**
 * Semana (lunes) del resumen si ya toca: lunes a partir de las 8:00 en la zona del hogar.
 * Si el servidor estuvo caído a esa hora, sigue tocando el resto del lunes.
 */
export function mondaySummaryDue(now: Date, tz: string): string | null {
  const today = todayInTz(now, tz);
  if (weekday(today) !== 1 || localHour(now, tz) < MONDAY_SUMMARY_HOUR) return null;
  return ymdToString(today);
}

/** Semana que se enviaría sola: domingo a partir de las 20:00 en la zona del hogar (la del lunes siguiente). */
export function autoSendDue(now: Date, tz: string): string | null {
  const today = todayInTz(now, tz);
  if (weekday(today) !== 0 || localHour(now, tz) < AUTO_SEND_HOUR) return null;
  return ymdToString(planTargetWeek(today));
}

export type AutoSkip = 'already_sent' | 'no_list' | 'empty_list';

/** Un plan automático nunca sale si ya se envió esa semana, o si la lista no existe o está vacía. */
export function autoSendBlocker(s: { alreadySent: boolean; hasList: boolean; itemCount: number }): AutoSkip | null {
  if (s.alreadySent) return 'already_sent';
  if (!s.hasList) return 'no_list';
  if (s.itemCount === 0) return 'empty_list';
  return null;
}
