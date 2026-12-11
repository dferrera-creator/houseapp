'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button, Notice, Select, TextField } from '@/components/ui';
import { agregarIntegrante, type AgregarState } from './actions';

export function AgregarIntegrante() {
  const t = useTranslations('household');
  const tr = useTranslations('roles');
  const [state, action, pending] = useActionState<AgregarState, FormData>(agregarIntegrante, { name: '', role: 'member' });
  return (
    <form action={action} className="flex flex-col gap-4 sm:max-w-md" noValidate>
      {state.added && <Notice tone="exito">{state.added}</Notice>}
      <TextField name="name" label={t('memberName')} defaultValue={state.name} key={state.added ?? 'n'} maxLength={60} autoComplete="off" required error={state.error} />
      <Select
        name="role"
        label={t('memberRole')}
        defaultValue={state.role}
        options={[
          { value: 'member', label: tr('member') },
          { value: 'staff', label: tr('staff') },
        ]}
      />
      <Button type="submit" variant="accion" pending={pending}>
        {t('addMember')}
      </Button>
    </form>
  );
}
