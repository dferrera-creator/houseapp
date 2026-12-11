import { addDays, ymdToString, type YMD } from '@/lib/onboarding/time';
import { planTargetWeek } from './week';

export type Streak = {
  /** Semanas con plan enviado entre las últimas 4 (la más reciente primero). */
  weeks: { week: string; sent: boolean }[];
  lastFour: number;
  /** Semanas seguidas con plan enviado, contando hacia atrás desde la semana de referencia. */
  streak: number;
  /** Meta de producto: plan enviado en al menos 3 de las últimas 4 semanas. */
  meetsGoal: boolean;
};

/**
 * Racha del ritual. Una semana cuenta si hubo un plan enviado para ella (lunes en la zona del hogar).
 * La semana de referencia es la que se está planeando si ya se envió; si no, la anterior, para que
 * un domingo a media mañana no muestre la racha rota antes de tiempo.
 */
export function computeStreak(sentWeeks: Iterable<string>, today: YMD): Streak {
  const sent = new Set(sentWeeks);
  const target = planTargetWeek(today);
  const ref = sent.has(ymdToString(target)) ? target : addDays(target, -7);
  const weeks = Array.from({ length: 4 }, (_, i) => {
    const week = ymdToString(addDays(ref, -7 * i));
    return { week, sent: sent.has(week) };
  });
  let streak = 0;
  for (let i = 0; ; i++) {
    if (!sent.has(ymdToString(addDays(ref, -7 * i)))) break;
    streak++;
    if (i > 520) break; // diez años de domingos: tope de seguridad
  }
  const lastFour = weeks.filter((w) => w.sent).length;
  return { weeks, lastFour, streak, meetsGoal: lastFour >= 3 };
}
