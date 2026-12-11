import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { Donut, ProgressBar } from '@/components/Charts';
import { Button, Card, Icon, IconBadge, Notice, PageHeader, Pill } from '@/components/ui';
import { createClient } from '@/lib/db/server';
import { monthlyTotal, upcoming, type Bill } from '@/lib/finanzas/due';
import { getMyHousehold } from '@/lib/household';
import { addDays, todayInTz, ymdToString } from '@/lib/onboarding/time';
import {
  budgetStatus, CATEGORY_STYLE, monthBounds, monthKey, parseMonth, shiftMonth, summarize, type Category, type Tx,
} from '@/lib/presupuesto/summary';
import { deshacerPago, marcarPagado } from './actions';
import { MovimientoDialog, PresupuestoDialog, QuitarMovimientoDialog, type MovimientoInicial } from './MovimientoDialog';
import { QuitarReciboDialog, ReciboDialog, type ReciboInicial } from './ReciboDialog';

type Vista = 'resumen' | 'movimientos' | 'pagos';

export default async function FinanzasPage({ searchParams }: { searchParams: Promise<{ vista?: string; mes?: string }> }) {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');

  const t = await getTranslations('finance');
  if (household.myRole === 'staff') {
    return (
      <AppShell signedIn current="finanzas" role="staff">
        <PageHeader title={t('title')} icon="wallet" tint="verde" />
        <Notice tone="info" className="mt-4">{t('readOnly')}</Notice>
      </AppShell>
    );
  }

  const sp = await searchParams;
  const vista: Vista = sp.vista === 'movimientos' || sp.vista === 'pagos' ? sp.vista : 'resumen';
  const fmt = await getFormatter();
  const today = todayInTz(new Date(), household.timezone);
  const todayStr = ymdToString(today);
  const cur = parseMonth(sp.mes) ?? { y: today.y, m: today.m };
  const prev = shiftMonth(cur.y, cur.m, -1);
  const next = shiftMonth(cur.y, cur.m, 1);
  const { from, to } = monthBounds(cur.y, cur.m);
  const monthLabel = fmt.dateTime(new Date(Date.UTC(cur.y, cur.m - 1, 15)), { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const href = (v: Vista, mes = monthKey(cur.y, cur.m)) => `/finanzas?vista=${v}&mes=${mes}`;

  const supabase = await createClient();
  const money = (cents: number) => fmt.number(cents / 100, { style: 'currency', currency: 'MXN', maximumFractionDigits: cents % 100 === 0 ? 0 : 2 });
  const dateLabel = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });

  const { data: txRows } = await supabase
    .from('transactions')
    .select('id, kind, amount_cents, category, occurred_on, note')
    .eq('household_id', household.id)
    .gte('occurred_on', from)
    .lte('occurred_on', to)
    .order('occurred_on', { ascending: false });
  const txs = (txRows ?? []) as Tx[];
  const sum = summarize(txs);
  const { data: budgetRows } = await supabase.from('budgets').select('category, limit_cents').eq('household_id', household.id);
  const budgets = new Map(((budgetRows ?? []) as { category: Category; limit_cents: number }[]).map((b) => [b.category, b.limit_cents]));

  const blankMove: MovimientoInicial = { id: null, kind: 'expense', amount: '', category: 'despensa', date: todayStr, note: '' };
  const balanceTone = sum.balance > 0 ? 'text-nopal-texto' : sum.balance < 0 ? 'text-jamaica-texto' : 'text-tinta';
  const balanceSign = sum.balance > 0 ? '+' : sum.balance < 0 ? '−' : '';
  const balanceHint = sum.balance > 0 ? t('balanceHint.positive') : sum.balance < 0 ? t('balanceHint.negative') : t('balanceHint.zero');

  const tab = (v: Vista, label: string) => (
    <Link
      key={v}
      href={href(v)}
      aria-current={vista === v ? 'page' : undefined}
      className={`flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-lg px-2 py-1 text-center text-[0.95rem] font-semibold leading-tight ${vista === v ? 'bg-white text-pino shadow' : 'text-niebla'}`}
    >
      {label}
    </Link>
  );

  return (
    <AppShell signedIn current="finanzas" role={household.myRole}>
      <PageHeader
        title={t('title')}
        lead={t('lead')}
        icon="wallet"
        tint="verde"
        action={vista === 'pagos' ? <ReciboDialog initial={{ id: null, name: '', amount: '', frequency: 'monthly', day: 1, month: null, remind: 3 }} trigger={t('add')} title={t('addTitle')} variant="accion" /> : <MovimientoDialog initial={blankMove} trigger={t('addMove')} title={t('addMoveTitle')} />}
      />

      <nav aria-label={t('tabs.label')} className="mt-6 flex gap-1 rounded-xl bg-[#eef1ef] p-1">
        {tab('resumen', t('tabs.summary'))}
        {tab('movimientos', t('tabs.moves'))}
        {tab('pagos', t('tabs.bills'))}
      </nav>

      {vista !== 'pagos' && (
        <>
          <div className="mt-5 flex items-center justify-between gap-2">
            <Link href={href(vista, monthKey(prev.y, prev.m))} aria-label={t('month.prev')} className="inline-flex size-11 items-center justify-center rounded-full bg-white shadow">
              <Icon name="chevronLeft" size={20} />
            </Link>
            <p className="text-destacado font-bold first-letter:uppercase" aria-live="polite">{monthLabel}</p>
            <Link href={href(vista, monthKey(next.y, next.m))} aria-label={t('month.next')} className="inline-flex size-11 items-center justify-center rounded-full bg-white shadow">
              <Icon name="chevronRight" size={20} />
            </Link>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Card>
              <div className="flex items-center gap-2 text-nopal-texto">
                <IconBadge name="arrowUp" tint="verde" size={32} />
                <p className="font-semibold">{t('income')}</p>
              </div>
              <p data-testid="total-ingresos" className="mt-2 text-titulo-3 font-bold text-nopal-texto">{`+${money(sum.income)}`}</p>
            </Card>
            <Card>
              <div className="flex items-center gap-2 text-jamaica-texto">
                <IconBadge name="arrowDown" tint="rojo" size={32} />
                <p className="font-semibold">{t('expense')}</p>
              </div>
              <p data-testid="total-gastos" className="mt-2 text-titulo-3 font-bold text-jamaica-texto">{`−${money(sum.expense)}`}</p>
            </Card>
            <Card className="sm:bg-pino sm:text-papel">
              <p className="font-semibold">{t('balance')}</p>
              <p data-testid="saldo" className={`mt-2 text-titulo-3 font-bold ${balanceTone} sm:text-papel`}>{`${balanceSign}${money(Math.abs(sum.balance))}`}</p>
              <p className="text-ayuda opacity-80">{balanceHint}</p>
            </Card>
          </div>
        </>
      )}

      {vista === 'resumen' && (
        <section className="mt-6 grid gap-4 lg:grid-cols-2" aria-label={t('spentBy')}>
          <Card>
            <h2 className="text-destacado font-bold">{t('spentBy')}</h2>
            {sum.byCategory.length === 0 ? (
              <p className="mt-3 text-niebla">{t('summaryEmpty', { month: monthLabel })}</p>
            ) : (
              <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
                <Donut
                  label={t('donutLabel', { month: monthLabel })}
                  segments={sum.byCategory.map((c) => ({ value: c.cents, color: CATEGORY_STYLE[c.category].color }))}
                  center={<><span className="text-ayuda text-niebla">{t('donutCenter')}</span><span className="font-bold">{money(sum.expense)}</span></>}
                />
                <ul className="w-full min-w-0 flex-1 space-y-2">
                  {sum.byCategory.map((c) => (
                    <li key={c.category} className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ backgroundColor: CATEGORY_STYLE[c.category].color }} />
                        <span className="truncate">{t(`categories.${c.category}`)}</span>
                      </span>
                      <span className="shrink-0 font-semibold">{money(c.cents)} <span className="text-ayuda font-normal text-niebla">{fmt.number(c.pct / 100, { style: 'percent' })}</span></span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-destacado font-bold">{t('budget.title')}</h2>
              <PresupuestoDialog category="" limit="" label={t('budget.set')} />
            </div>
            {budgets.size === 0 ? (
              <p className="mt-3 text-niebla">{t('budget.pickCategory')}</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {[...budgets.entries()].map(([cat, limit]) => {
                  const spent = sum.byCategory.find((c) => c.category === cat)?.cents ?? 0;
                  const st = budgetStatus(spent, limit);
                  const name = t(`categories.${cat}`);
                  return (
                    <li key={cat}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 font-semibold">
                          <IconBadge name={CATEGORY_STYLE[cat].icon} tint={CATEGORY_STYLE[cat].tint} size={28} />
                          {name}
                        </span>
                        <PresupuestoDialog category={cat} limit={String(limit / 100)} label={t('budget.edit')} triggerLabel={`${t('budget.edit')}: ${name}`} />
                      </div>
                      <ProgressBar className="mt-2" pct={Math.min(st.pct, 100)} tone={st.state === 'over' ? 'over' : st.state === 'near' ? 'near' : 'ok'} label={t('budget.progress', { category: name })} />
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-ayuda text-niebla">
                        <span>{t('budget.of', { spent: money(spent), limit: money(limit) })}</span>
                        {st.state === 'over' ? <Pill tone="mal">{t('budget.over', { amount: money(-st.left) })}</Pill> : st.state === 'near' ? <Pill tone="alerta">{t('budget.near')}</Pill> : <Pill tone="ok">{t('budget.left', { amount: money(st.left) })}</Pill>}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </section>
      )}

      {vista === 'movimientos' && (
        <section className="mt-6" aria-label={t('tabs.moves')}>
          {txs.length === 0 ? (
            <Card><p className="text-niebla">{t('movesEmpty', { month: monthLabel })}</p></Card>
          ) : (
            <div className="space-y-5">
              {[...new Set(txs.map((x) => x.occurred_on))].map((day) => (
                <div key={day}>
                  <h2 className="mb-2 font-bold first-letter:uppercase text-niebla">{dateLabel(day)}</h2>
                  <Card className="!p-0">
                    <ul className="divide-y divide-[#eef1ef]">
                      {txs.filter((x) => x.occurred_on === day).map((x) => {
                        const st = CATEGORY_STYLE[x.category];
                        const income = x.kind === 'income';
                        const what = `${t(`categories.${x.category}`)} ${income ? '+' : '−'}${money(x.amount_cents)}`;
                        return (
                          <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                            <IconBadge name={st.icon} tint={st.tint} />
                            <div className="min-w-32 flex-1">
                              <p className="font-semibold">{t(`categories.${x.category}`)}</p>
                              {x.note && <p className="truncate text-ayuda text-niebla">{x.note}</p>}
                            </div>
                            <p className={`font-bold ${income ? 'text-nopal-texto' : 'text-jamaica-texto'}`} aria-label={income ? t('signIncome', { amount: money(x.amount_cents) }) : t('signExpense', { amount: money(x.amount_cents) })}>
                              {`${income ? '+' : '−'}${money(x.amount_cents)}`}
                            </p>
                            <span className="flex gap-1">
                              <MovimientoDialog
                                variant="discreto"
                                initial={{ id: x.id, kind: x.kind, amount: String(x.amount_cents / 100), category: x.category, date: x.occurred_on, note: x.note ?? '' }}
                                trigger={t('edit')}
                                triggerLabel={t('moveEditAria', { what })}
                                title={t('editMoveTitle')}
                              />
                              <QuitarMovimientoDialog id={x.id} what={what} month={monthLabel} />
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </Card>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {vista === 'pagos' && <PagosRecurrentes householdId={household.id} today={today} />}
    </AppShell>
  );

  async function PagosRecurrentes({ householdId, today: td }: { householdId: string; today: typeof today }) {
    const { data: billRows } = await supabase
      .from('recurring_bills')
      .select('id, name, amount_cents, frequency, due_day, due_month, remind_days, active')
      .eq('household_id', householdId)
      .order('name', { ascending: true });
    const bills = (billRows ?? []) as Bill[];
    const { data: paidRows } = await supabase
      .from('bill_payments')
      .select('bill_id, due_date')
      .eq('household_id', householdId)
      .gte('due_date', ymdToString(addDays(td, -30)));
    const dues = upcoming(bills, (paidRows ?? []) as { bill_id: string; due_date: string }[], td);
    const total = monthlyTotal(bills);
    const toInitial = (b: Bill): ReciboInicial => ({
      id: b.id, name: b.name, amount: b.amount_cents === null ? '' : String(b.amount_cents / 100), frequency: b.frequency, day: b.due_day, month: b.due_month, remind: b.remind_days,
    });
    const pill = { overdue: 'mal', week: 'alerta', soon: 'info', later: 'neutro', paid: 'ok' } as const;
    return (
      <section className="mt-6">
        {bills.length > 0 && (
          <p className="font-semibold">
            {t('monthlyTotal', { amount: money(total.cents) })}
            {total.withoutAmount > 0 && <span className="block text-pequeno font-normal text-niebla">{t('withoutAmount', { count: total.withoutAmount })}</span>}
          </p>
        )}
        {bills.length === 0 ? (
          <Card className="mt-3"><p className="text-niebla">{t('empty')}</p></Card>
        ) : (
          <>
            <h2 className="mt-4 text-destacado font-bold">{t('listLabel')}</h2>
            {dues.length === 0 && <p className="mt-2 text-niebla">{t('nothingSoon')}</p>}
            <ul className="mt-3 grid gap-3 md:grid-cols-2 md:items-start">
              {dues.map((d) => (
                <Card as="li" key={`${d.bill.id}-${d.date}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="font-semibold">{d.bill.name}</span>
                    <Pill tone={pill[d.status]}>{t(`status.${d.status}`)}</Pill>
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
                </Card>
              ))}
            </ul>

            <h2 className="mt-8 text-destacado font-bold">{t('bills')}</h2>
            <Card className="mt-3 !p-0">
              <ul className="divide-y divide-[#eef1ef]">
                {bills.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <span className="flex items-center gap-3">
                      <IconBadge name="doc" tint="ambar" />
                      <span>
                        <span className="font-semibold">{b.name}</span>
                        <span className="block text-pequeno text-niebla">{t(`frequency.${b.frequency}`)}</span>
                      </span>
                    </span>
                    <span className="flex flex-wrap gap-1">
                      <ReciboDialog initial={toInitial(b)} trigger={t('edit')} triggerLabel={t('editAria', { name: b.name })} title={t('editTitle', { name: b.name })} />
                      <QuitarReciboDialog id={b.id} name={b.name} />
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        )}
      </section>
    );
  }
}
