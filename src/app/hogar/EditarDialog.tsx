'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState } from 'react';
import { Button, Dialog, Notice, Select, TextField } from '@/components/ui';
import { editarIntegrante, type EditarState } from './actions';

export function EditarDialog({
  memberId,
  name,
  age,
  email,
}: {
  memberId: string;
  name: string;
  age: number | null;
  /** undefined: no se puede cambiar el correo; string: el correo actual (vacío si no tiene). */
  email?: string;
}) {
  const t = useTranslations('household');
  const to = useTranslations('onboarding');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<EditarState, FormData>(editarIntegrante.bind(null, memberId), {});

  return (
    <>
      <Button variant="discreto" onClick={() => setOpen(true)} aria-label={`${t('edit')}: ${name}`}>
        {t('edit')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('editTitle', { name })} closeLabel={tc('close')}>
        <form action={action} className="flex flex-col gap-4" noValidate>
          {state.error && <Notice tone="error">{state.error}</Notice>}
          {state.saved && <Notice tone="exito">{t('saved')}</Notice>}
          <TextField name="name" label={t('memberName')} defaultValue={name} maxLength={60} autoComplete="off" required />
          <Select
            name="age"
            label={t('age')}
            defaultValue={age === null ? '' : String(age)}
            options={[
              { value: '', label: to('kids.agePlaceholder') },
              ...Array.from({ length: 18 }, (_, n) => ({ value: String(n), label: to('kids.ageOption', { n }) })),
            ]}
          />
          {email !== undefined && (
            <TextField name="email" type="email" label={t('email')} hint={t('emailHint')} defaultValue={email} maxLength={254} autoComplete="off" />
          )}
          <Button type="submit" variant="primario" pending={pending}>
            {t('save')}
          </Button>
        </form>
      </Dialog>
    </>
  );
}
