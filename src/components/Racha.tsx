import { getFormatter, getTranslations } from 'next-intl/server';
import type { Streak } from '@/lib/ritual/streak';

/** Ritmo del ritual, en positivo: nunca se muestra como falla ni como castigo. */
export async function Racha({ streak }: { streak: Streak }) {
  const t = await getTranslations('plan.streak');
  const fmt = await getFormatter();
  const weekLabel = (w: string) => fmt.dateTime(new Date(`${w}T12:00:00Z`), { day: 'numeric', month: 'long', timeZone: 'UTC' });
  // De la más antigua a la más reciente, de izquierda a derecha.
  const weeks = [...streak.weeks].reverse();
  return (
    <section aria-labelledby="racha-titulo" className="mt-6 rounded-base border border-agua bg-white p-4" data-testid="racha">
      <h2 id="racha-titulo" className="text-titulo-3">
        {t('title')}
      </h2>
      <ul className="mt-3 flex gap-2">
        {weeks.map((w) => (
          <li key={w.week}>
            <span
              role="img"
              aria-label={w.sent ? t('weekSent', { week: weekLabel(w.week) }) : t('weekPending', { week: weekLabel(w.week) })}
              className={`block size-6 rounded-full border-2 border-pino ${w.sent ? 'bg-pino' : 'bg-transparent'}`}
            />
          </li>
        ))}
      </ul>
      <p className="mt-3 font-semibold">{t('last4', { n: streak.lastFour })}</p>
      {streak.streak > 1 && <p className="text-niebla">{t('run', { n: streak.streak })}</p>}
      {streak.meetsGoal && <p className="mt-1 text-nopal">{t('good')}</p>}
    </section>
  );
}
