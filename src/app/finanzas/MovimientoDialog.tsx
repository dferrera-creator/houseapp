'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState } from 'react';
import { Button, Dialog, Notice, Select, SubmitButton, TextField } from '@/components/ui';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Category, type Kind } from '@/lib/presupuesto/summary';
import { guardarMovimiento, guardarPresupuesto, quitarMovimiento, type ReciboState } from './actions';

export type MovimientoInicial = { id: string | null; kind: Kind; amount: string; category: Category; date: string; note: string };

export function MovimientoDialog({ initial, trigger, triggerLabel, title, variant = 'accion' }: {
  initial: MovimientoInicial; trigger: string; triggerLabel?: string; title: string; variant?: 'accion' | 'discreto';
}) {
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)} aria-label={triggerLabel}>
        {trigger}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title} closeLabel={tc('close')}>
        {open && <MovimientoForm initial={initial} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

function MovimientoForm({ initial, onDone }: { initial: MovimientoInicial; onDone: () => void }) {
  const t = useTranslations('finance');
  const [state, action, pending] = useActionState<ReciboState, FormData>(guardarMovimiento.bind(null, initial.id), {});
  const [kind, setKind] = useState<Kind>(initial.kind);
  const [category, setCategory] = useState<Category>(initial.category);
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) onDone();
  }
  const cats = kind === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const pick = (k: Kind) => {
    setKind(k);
    setCategory(k === 'income' ? 'salario' : 'despensa');
  };
  const seg = (k: Kind, tone: string) => (
    <label
      className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg px-3 font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-pino ${
        kind === k ? `${tone} shadow` : 'text-niebla'
      }`}
    >
      <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => pick(k)} className="sr-only" />
      {t(`moveKind.${k}`)}
    </label>
  );
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <fieldset>
        <legend className="mb-1.5 font-semibold">{t('moveKind.label')}</legend>
        <div className="flex gap-1 rounded-xl bg-[#eef1ef] p-1">
          {seg('expense', 'bg-white text-jamaica-texto')}
          {seg('income', 'bg-white text-nopal-texto')}
        </div>
      </fieldset>
      <TextField name="amount" label={t('moveFields.amount')} inputMode="decimal" defaultValue={initial.amount} autoComplete="off" required />
      <Select
        name="category"
        label={t('moveFields.category')}
        value={category}
        onChange={(e) => setCategory(e.target.value as Category)}
        options={cats.map((c) => ({ value: c, label: t(`categories.${c}`) }))}
      />
      <TextField name="date" type="date" label={t('moveFields.date')} defaultValue={initial.date} required />
      <TextField name="note" label={t('moveFields.note')} defaultValue={initial.note} maxLength={120} autoComplete="off" />
      <Button type="submit" variant="primario" pending={pending}>
        {t('moveSave')}
      </Button>
    </form>
  );
}

export function QuitarMovimientoDialog({ id, what, month }: { id: string; what: string; month: string }) {
  const t = useTranslations('finance');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="discreto" onClick={() => setOpen(true)} aria-label={t('moveRemoveAria', { what })}>
        {t('remove')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('moveRemoveTitle')} closeLabel={tc('cancel')}>
        <p>{t('moveRemoveConfirm', { month })}</p>
        <form action={quitarMovimiento.bind(null, id)} className="mt-4">
          <SubmitButton variant="primario">{t('remove')}</SubmitButton>
        </form>
      </Dialog>
    </>
  );
}

export function PresupuestoDialog({ category, limit, label, triggerLabel }: { category: Category | ''; limit: string; label: string; triggerLabel?: string }) {
  const t = useTranslations('finance');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secundario" onClick={() => setOpen(true)} aria-label={triggerLabel}>
        {label}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('budget.title')} closeLabel={tc('close')}>
        {open && <PresupuestoForm category={category} limit={limit} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

function PresupuestoForm({ category, limit, onDone }: { category: Category | ''; limit: string; onDone: () => void }) {
  const t = useTranslations('finance');
  const [state, action, pending] = useActionState<ReciboState, FormData>(guardarPresupuesto, {});
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) onDone();
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Select name="category" label={t('moveFields.category')} defaultValue={category || 'despensa'} options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: t(`categories.${c}`) }))} />
      <TextField name="limit" label={t('budget.field')} hint={t('budget.hint')} inputMode="decimal" defaultValue={limit} autoComplete="off" />
      <Button type="submit" variant="primario" pending={pending}>
        {t('budget.save')}
      </Button>
    </form>
  );
}
