'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button, Notice, TextField } from '@/components/ui';
import { crearHogar, type CrearHogarState } from './actions';

export function CrearHogarForm() {
  const t = useTranslations('createHousehold');
  const [state, action, pending] = useActionState<CrearHogarState, FormData>(crearHogar, {
    householdName: '',
    yourName: '',
    errors: {},
  });
  return (
    <form action={action} className="flex max-w-md flex-col gap-5" noValidate>
      {state.errors.form && <Notice tone="error">{state.errors.form}</Notice>}
      <TextField
        name="householdName"
        label={t('householdName')}
        hint={t('householdNameHint')}
        defaultValue={state.householdName}
        maxLength={80}
        autoComplete="off"
        required
        autoFocus
        error={state.errors.householdName}
      />
      <TextField
        name="yourName"
        label={t('yourName')}
        hint={t('yourNameHint')}
        defaultValue={state.yourName}
        maxLength={60}
        autoComplete="given-name"
        required
        error={state.errors.yourName}
      />
      <Button type="submit" variant="accion" pending={pending}>
        {t('submit')}
      </Button>
    </form>
  );
}
