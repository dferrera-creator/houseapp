import data from '@/data/fechas-culturales.json';
import { addDays } from '@/lib/onboarding/time';
import { ymdKey, type YMD } from '@/lib/ritual/week';

export type CulturalDate = { id: string; date: string };

export const CULTURAL_DATES: CulturalDate[] = data.fechas;

/** Fechas culturales que caen en los 7 días que empiezan en `start`. */
export function culturalForWeek(start: YMD): CulturalDate[] {
  const keys = new Set(Array.from({ length: 7 }, (_, i) => ymdKey(addDays(start, i))));
  return CULTURAL_DATES.filter((c) => keys.has(c.date));
}
