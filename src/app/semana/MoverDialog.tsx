'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState } from 'react';
import { Button, Dialog, Notice, TextField } from '@/components/ui';
import { moverEvento, type SemanaState } from './actions';

export function MoverDialog({
  eventId,
  title,
  date,
  time,
}: {
  eventId: string;
  title: string;
  date: string;
  time: string;
}) {
  const t = useTranslations('week');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<SemanaState, FormData>(moverEvento.bind(null, eventId), {});

  // Al guardar con éxito se cierra el diálogo (derivado del estado, sin efectos).
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) setOpen(false);
  }

  return (
    <>
      <Button variant="discreto" onClick={() => setOpen(true)} aria-label={t('moveTitle', { title })}>
        {t('move')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('moveTitle', { title })} closeLabel={tc('cancel')}>
        <form action={action} className="flex flex-col gap-4" noValidate>
          {state.error && <Notice tone="error">{state.error}</Notice>}
          <TextField name="date" type="date" label={t('moveDay')} defaultValue={date} required />
          <TextField name="time" type="time" label={t('moveTime')} defaultValue={time} required />
          <Button type="submit" variant="primario" pending={pending}>
            {t('moveSave')}
          </Button>
        </form>
      </Dialog>
    </>
  );
}
