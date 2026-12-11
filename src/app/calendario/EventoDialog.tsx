'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState } from 'react';
import { Button, Checkbox, Dialog, Notice, Select, SubmitButton, TextField } from '@/components/ui';
import { guardarEvento, quitarEvento, type EventoState } from './actions';

export type EventoInicial = {
  id: string | null;
  title: string;
  date: string;
  start: string;
  end: string;
  allDay: boolean;
  member: string;
  weekly: boolean;
};

type Persona = { id: string; name: string };

/** Crea o edita un evento. El formulario solo existe mientras el diálogo está abierto. */
export function EventoDialog({
  initial,
  members,
  trigger,
  triggerLabel,
  title,
  variant = 'secundario',
}: {
  initial: EventoInicial;
  members: Persona[];
  trigger: string;
  triggerLabel?: string;
  title: string;
  variant?: 'secundario' | 'discreto' | 'accion';
}) {
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)} aria-label={triggerLabel}>
        {trigger}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title} closeLabel={tc('close')}>
        {open && <EventoForm initial={initial} members={members} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

function EventoForm({ initial, members, onDone }: { initial: EventoInicial; members: Persona[]; onDone: () => void }) {
  const t = useTranslations('calendar');
  const [state, action, pending] = useActionState<EventoState, FormData>(guardarEvento.bind(null, initial.id), {});
  const [allDay, setAllDay] = useState(initial.allDay);
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) onDone();
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <TextField name="title" label={t('fieldTitle')} defaultValue={initial.title} maxLength={100} autoComplete="off" required />
      <TextField name="date" type="date" label={t('fieldDate')} defaultValue={initial.date} required />
      <Checkbox name="allDay" label={t('fieldAllDay')} checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
      {!allDay && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField name="start" type="time" label={t('fieldStart')} defaultValue={initial.start} required />
          <TextField name="end" type="time" label={t('fieldEnd')} defaultValue={initial.end} />
        </div>
      )}
      <Select
        name="member"
        label={t('fieldMember')}
        defaultValue={initial.member}
        options={[{ value: '', label: t('everyone') }, ...members.map((m) => ({ value: m.id, label: m.name }))]}
      />
      <Checkbox name="weekly" label={t('fieldRepeat')} defaultChecked={initial.weekly} />
      <Button type="submit" variant="primario" pending={pending}>
        {t('save')}
      </Button>
    </form>
  );
}

export function QuitarEventoDialog({ id, title, weekly }: { id: string; title: string; weekly: boolean }) {
  const t = useTranslations('calendar');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="discreto" onClick={() => setOpen(true)} aria-label={t('removeAria', { title })}>
        {t('remove')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('removeTitle', { title })} closeLabel={tc('cancel')}>
        <p>{weekly ? t('removeSeries') : t('removeConfirm')}</p>
        <form action={quitarEvento.bind(null, id)} className="mt-4">
          <SubmitButton variant="primario">{t('remove')}</SubmitButton>
        </form>
      </Dialog>
    </>
  );
}
