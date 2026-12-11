type Tr = (key: string, values?: Record<string, string | number>) => string;

/** "3 años 2 meses", "5 meses" o "Menos de un mes". */
export function edadTexto(t: Tr, a: { years: number; months: number } | null): string {
  if (!a) return t('age.unknown');
  if (a.years === 0 && a.months === 0) return t('age.newborn');
  return [a.years > 0 ? t('age.years', { count: a.years }) : '', a.months > 0 ? t('age.months', { count: a.months }) : ''].filter(Boolean).join(' ');
}

/** "Faltan 12 días", "Es hoy" o "Venció hace 3 días". */
export function careText(t: Tr, days: number): string {
  if (days < 0) return t('care.overdue', { count: -days });
  if (days === 0) return t('care.today');
  return t('care.inDays', { count: days });
}
