'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState } from 'react';
import { Button, Dialog, Notice, Select, SubmitButton, TextField } from '@/components/ui';
import { guardarRecibo, quitarRecibo, type ReciboState } from './actions';

export type ReciboInicial = {
  id: string | null;
  name: string;
  amount: string;
  frequency: 'monthly' | 'bimonthly' | 'annual';
  day: number;
  month: number | null;
  remind: number;
};

const CATALOG = ['luz', 'agua', 'gas', 'internet', 'telefono', 'renta', 'colegiatura', 'streaming'] as const;

export function ReciboDialog({ initial, trigger, triggerLabel, title, variant = 'secundario' }: { initial: ReciboInicial; trigger: string; triggerLabel?: string; title: string; variant?: 'secundario' | 'accion' }) {
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)} aria-label={triggerLabel}>
        {trigger}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title} closeLabel={tc('close')}>
        {open && <ReciboForm initial={initial} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

function ReciboForm({ initial, onDone }: { initial: ReciboInicial; onDone: () => void }) {
  const t = useTranslations('finance');
  const [state, action, pending] = useActionState<ReciboState, FormData>(guardarRecibo.bind(null, initial.id), {});
  const [name, setName] = useState(initial.name);
  const [frequency, setFrequency] = useState(initial.frequency);
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) onDone();
  }
  const months = t.raw('months') as string[];
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {initial.id === null && (
        <div>
          <p className="text-pequeno font-semibold">{t('suggestions')}</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {CATALOG.map((c) => (
              <li key={c}>
                <Button variant="discreto" type="button" onClick={() => setName(t(`catalog.${c}`))}>
                  {t(`catalog.${c}`)}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <TextField name="name" label={t('fieldName')} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" required />
      <TextField name="amount" label={t('fieldAmount')} hint={t('fieldAmountHint')} inputMode="decimal" defaultValue={initial.amount} autoComplete="off" />
      <Select
        name="frequency"
        label={t('fieldFrequency')}
        value={frequency}
        onChange={(e) => setFrequency(e.target.value as typeof frequency)}
        options={(['monthly', 'bimonthly', 'annual'] as const).map((f) => ({ value: f, label: t(`frequency.${f}`) }))}
      />
      {frequency !== 'monthly' && (
        <Select
          name="month"
          label={t('fieldMonth')}
          defaultValue={String(initial.month ?? 1)}
          options={months.map((m, i) => ({ value: String(i + 1), label: m }))}
        />
      )}
      <TextField name="day" type="number" label={t('fieldDay')} hint={t('fieldDayHint')} min={1} max={31} defaultValue={String(initial.day)} required />
      <TextField name="remind" type="number" label={t('fieldRemind')} min={0} max={14} defaultValue={String(initial.remind)} required />
      <Button type="submit" variant="primario" pending={pending}>
        {t('save')}
      </Button>
    </form>
  );
}

export function QuitarReciboDialog({ id, name }: { id: string; name: string }) {
  const t = useTranslations('finance');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="discreto" onClick={() => setOpen(true)} aria-label={t('removeAria', { name })}>
        {t('remove')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('removeTitle', { name })} closeLabel={tc('cancel')}>
        <p>{t('removeConfirm')}</p>
        <form action={quitarRecibo.bind(null, id)} className="mt-4">
          <SubmitButton variant="primario">{t('remove')}</SubmitButton>
        </form>
      </Dialog>
    </>
  );
}
