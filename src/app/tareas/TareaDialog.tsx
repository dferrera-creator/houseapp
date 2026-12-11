'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState } from 'react';
import { Button, Checkbox, Dialog, Notice, Select, SubmitButton, TextField } from '@/components/ui';
import { crearReto, guardarTarea, quitarTarea, cerrarReto, type TareaState } from './actions';

export type TareaInicial = { id: string | null; title: string; weekday: number; member: string; weekly: boolean };
type Persona = { id: string; name: string };

export function TareaDialog({ initial, members, week, trigger, triggerLabel, title }: {
  initial: TareaInicial; members: Persona[]; week: string; trigger: string; triggerLabel?: string; title: string;
}) {
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secundario" onClick={() => setOpen(true)} aria-label={triggerLabel}>
        {trigger}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title} closeLabel={tc('close')}>
        {open && <TareaForm initial={initial} members={members} week={week} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

function TareaForm({ initial, members, week, onDone }: { initial: TareaInicial; members: Persona[]; week: string; onDone: () => void }) {
  const t = useTranslations('chores');
  const [state, action, pending] = useActionState<TareaState, FormData>(guardarTarea.bind(null, initial.id), {});
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) onDone();
  }
  const days = t.raw('weekdays') as string[];
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <input type="hidden" name="week" value={week} />
      <TextField name="title" label={t('fieldTitle')} defaultValue={initial.title} maxLength={100} autoComplete="off" required />
      <Select name="weekday" label={t('fieldDay')} defaultValue={String(initial.weekday)} options={order.map((d) => ({ value: String(d), label: days[d]! }))} />
      <Select name="member" label={t('fieldMember')} defaultValue={initial.member} options={[{ value: '', label: t('everyone') }, ...members.map((m) => ({ value: m.id, label: m.name }))]} />
      <Checkbox name="weekly" label={t('fieldRepeat')} defaultChecked={initial.weekly} />
      <Button type="submit" variant="primario" pending={pending}>
        {t('save')}
      </Button>
    </form>
  );
}

export function QuitarTareaDialog({ id, title }: { id: string; title: string }) {
  const t = useTranslations('chores');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="discreto" onClick={() => setOpen(true)} aria-label={t('removeAria', { title })}>
        {t('remove')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('removeTitle', { title })} closeLabel={tc('cancel')}>
        <p>{t('removeConfirm')}</p>
        <form action={quitarTarea.bind(null, id)} className="mt-4">
          <SubmitButton variant="primario">{t('remove')}</SubmitButton>
        </form>
      </Dialog>
    </>
  );
}

export function RetoDialog({ minDate }: { minDate: string }) {
  const t = useTranslations('chores.challenge');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secundario" onClick={() => setOpen(true)}>
        {t('create')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('createTitle')} closeLabel={tc('close')}>
        {open && <RetoForm minDate={minDate} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

function RetoForm({ minDate, onDone }: { minDate: string; onDone: () => void }) {
  const t = useTranslations('chores.challenge');
  const [state, action, pending] = useActionState<TareaState, FormData>(crearReto, {});
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) onDone();
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <TextField name="title" label={t('fieldTitle')} maxLength={80} autoComplete="off" required />
      <TextField name="goal" type="number" label={t('fieldGoal')} hint={t('fieldGoalHint')} min={1} max={200} defaultValue="20" required />
      <TextField name="ends" type="date" label={t('fieldEnds')} min={minDate} required />
      <Button type="submit" variant="primario" pending={pending}>
        {t('save')}
      </Button>
    </form>
  );
}

export function CerrarRetoDialog({ id, title }: { id: string; title: string }) {
  const t = useTranslations('chores.challenge');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="discreto" onClick={() => setOpen(true)}>
        {t('close')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('closeTitle', { title })} closeLabel={tc('cancel')}>
        <p>{t('closeConfirm')}</p>
        <form action={cerrarReto.bind(null, id)} className="mt-4">
          <SubmitButton variant="primario">{t('close')}</SubmitButton>
        </form>
      </Dialog>
    </>
  );
}
