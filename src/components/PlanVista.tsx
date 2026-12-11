import { getFormatter, getTranslations } from 'next-intl/server';
import type { PlanSnapshot } from '@/lib/ritual/plan-email';

/** Plan enviado, para leer en el teléfono: lista por tienda y la semana por día. */
export async function PlanVista({ plan }: { plan: PlanSnapshot }) {
  const t = await getTranslations();
  const fmt = await getFormatter();
  const days = [...new Set([...plan.events.map((e) => e.date), ...plan.cultural.map((c) => c.date)])].sort();
  const dayLabel = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  return (
    <>
      <section aria-labelledby="vista-lista" className="mt-6">
        <h2 id="vista-lista" className="text-titulo-3">
          {t('share.listTitle')}
        </h2>
        {plan.items.length === 0 && <p className="mt-2 text-niebla">{t('share.noItems')}</p>}
        {(['tianguis', 'super'] as const).map((s) => {
          const items = plan.items.filter((i) => i.store === s);
          if (items.length === 0) return null;
          return (
            <div key={s} className="mt-3">
              <h3 className="font-bold">{t(`stores.${s}`)}</h3>
              <ul className="mt-1 list-disc ps-6">
                {items.map((i, idx) => (
                  <li key={idx}>{i.quantity ? `${i.name} (${i.quantity})` : i.name}</li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>
      <section aria-labelledby="vista-semana" className="mt-8">
        <h2 id="vista-semana" className="text-titulo-3">
          {t('share.weekTitle')}
        </h2>
        {days.length === 0 && <p className="mt-2 text-niebla">{t('share.noEvents')}</p>}
        {days.map((d) => (
          <div key={d} className="mt-3">
            <h3 className="font-bold first-letter:uppercase">{dayLabel(d)}</h3>
            <ul className="mt-1 list-disc ps-6">
              {plan.cultural.filter((c) => c.date === d).map((c, i) => (
                <li key={`c${i}`}>{c.name}</li>
              ))}
              {plan.events.filter((e) => e.date === d).map((e, i) => (
                <li key={`e${i}`}>{`${e.label} ${e.title} (${e.who})`}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      {plan.chores && plan.chores.length > 0 && (
        <section aria-labelledby="vista-tareas" className="mt-8">
          <h2 id="vista-tareas" className="text-titulo-3">
            {t('share.choresTitle')}
          </h2>
          <ul className="mt-2 list-disc ps-6">
            {plan.chores.map((c, i) => (
              <li key={i}>{t('share.choreLine', { day: dayLabel(c.date), title: c.title, who: c.who })}</li>
            ))}
          </ul>
        </section>
      )}
      {plan.bills && plan.bills.length > 0 && (
        <section aria-labelledby="vista-pagos" className="mt-8">
          <h2 id="vista-pagos" className="text-titulo-3">
            {t('share.billsTitle')}
          </h2>
          <ul className="mt-2 list-disc ps-6">
            {plan.bills.map((b, i) => (
              <li key={i}>{t('share.billLine', { day: dayLabel(b.date), name: b.name })}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
