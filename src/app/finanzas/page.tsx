import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { Button, Notice } from '@/components/ui';
import { createClient } from '@/lib/db/server';
import { monthlyTotal, upcoming, type Bill } from '@/lib/finanzas/due';
import { getMyHousehold } from '@/lib/household';
import { addDays, todayInTz, ymdToString } from '@/lib/onboarding/time';
import { deshacerPago, marcarPagado } from './actions';
import { QuitarReciboDialog, ReciboDialog, type ReciboInicial } from './ReciboDialog';

export default async function FinanzasPage() {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');

  const t = await getTranslations('finance');
  if (household.myRole === 'staff') {
    return (
      <AppShell signedIn current="finanzas" role="staff">
        <h1 className="text-titulo-2">{t('title')}</h1>
        <Notice tone="info" className="mt-4">{t('readOnly')}</Notice>
      </AppShell>
    );
  }

  const fmt = await getFormatter();
  const today = todayInTz(new Date(), household.timezone);
  const supabase = await createClient();
  const { data: billRows } = await supabase
    .from('recurring_bills')
    .select('id, name, amount_cents, frequency, due_day, due_month, remind_days, active')
    .eq('household_id', household.id)
    .order('name', { ascending: true });
  const bills = (billRows ?? []) as Bill[];
  const { data: paidRows } = await supabase
    .from('bill_payments')
    .select('bill_id, due_date')
    .eq('household_id', household.id)
    .gte('due_date', ymdToString(addDays(today, -30)));
  const dues = upcoming(bills, (paidRows ?? []) as { bill_id: string; due_date: string }[], today);
  const total = monthlyTotal(bills);
  const money = (cents: number) => fmt.number(cents / 100, { style: 'currency', currency: 'MXN', maximumFractionDigits: cents % 100 === 0 ? 0 : 2 });
  const dateLabel = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const toInitial = (b: Bill): ReciboInicial => ({
    id: b.id,
    name: b.name,
    amount: b.amount_cents === null ? '' : String(b.amount_cents / 100),
    frequency: b.frequency,
    day: b.due_day,
    month: b.due_month,
    remind: b.remind_days,
  });
  const blank: ReciboInicial = { id: null, name: '', amount: '', frequency: 'monthly', day: 1, month: null, remind: 3 };
  const tone = { overdue: 'text-jamaica', week: 'text-pino', soon: 'text-niebla', later: 'text-niebla', paid: 'text-nopal' } as const;

  return (
    <AppShell signedIn current="finanzas" role={household.myRole}>
      <h1 className="text-titulo-2">{t('title')}</h1>
      <p className="mt-2 text-niebla">{t('lead')}</p>
      {bills.length > 0 && (
        <p className="mt-3 font-semibold">
          {t('monthlyTotal', { amount: money(total.cents) })}
          {total.withoutAmount > 0 && <span className="block text-pequeno font-normal text-niebla">{t('withoutAmount', { count: total.withoutAmount })}</span>}
        </p>
      )}
      <div className="mt-4">
        <ReciboDialog initial={blank} trigger={t('add')} title={t('addTitle')} />
      </div>

      {bills.length === 0 ? (
        <p className="mt-6 text-niebla">{t('empty')}</p>
      ) : (
        <>
          <h2 className="mt-8 text-titulo-3">{t('listLabel')}</h2>
          {dues.length === 0 && <p className="mt-2 text-niebla">{t('nothingSoon')}</p>}
          <ul className="mt-3 grid gap-3 md:grid-cols-2 md:items-start">
            {dues.map((d) => (
              <li key={`${d.bill.id}-${d.date}`} className="rounded-base border border-niebla/40 bg-white p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-semibold">{d.bill.name}</span>
                  <span className={`text-pequeno font-semibold ${tone[d.status]}`}>{t(`status.${d.status}`)}</span>
                </div>
                <p className="text-niebla">
                  {t('dueLine', { date: dateLabel(d.date), amount: d.bill.amount_cents === null ? t('noAmount') : t('approx', { amount: money(d.bill.amount_cents) }) })}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {d.status === 'paid' ? (
                    <form action={deshacerPago.bind(null, d.bill.id, d.date)}>
                      <Button type="submit" variant="discreto" aria-label={t('undoAria', { name: d.bill.name })}>{t('undo')}</Button>
                    </form>
                  ) : (
                    <form action={marcarPagado.bind(null, d.bill.id, d.date)}>
                      <Button type="submit" variant="secundario" aria-label={t('markPaidAria', { name: d.bill.name, date: dateLabel(d.date) })}>{t('markPaid')}</Button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <h2 className="mt-8 text-titulo-3">{t('title')}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {bills.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-niebla/30 pb-2">
                <span>
                  <span className="font-semibold">{b.name}</span>
                  <span className="block text-pequeno text-niebla">{t(`frequency.${b.frequency}`)}</span>
                </span>
                <span className="flex flex-wrap gap-1">
                  <ReciboDialog initial={toInitial(b)} trigger={t('edit')} triggerLabel={t('editAria', { name: b.name })} title={t('editTitle', { name: b.name })} />
                  <QuitarReciboDialog id={b.id} name={b.name} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </AppShell>
  );
}
