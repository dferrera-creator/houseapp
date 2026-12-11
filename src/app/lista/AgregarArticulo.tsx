'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState } from 'react';
import { Button, Notice, Select, TextField } from '@/components/ui';
import { agregarArticulo, type ListaState } from './actions';

export function AgregarArticulo({ listId }: { listId: string }) {
  const t = useTranslations('list');
  const ts = useTranslations('stores');
  const [state, action, pending] = useActionState<ListaState, FormData>(agregarArticulo.bind(null, listId), {});
  const [seen, setSeen] = useState(state);
  const [saved, setSaved] = useState('');
  const [round, setRound] = useState(0);

  if (seen !== state) {
    setSeen(state);
    if (state.ok) setRound((n) => n + 1); // nuevo key: el formulario vuelve vacío
  }

  return (
    <form
      key={round}
      action={(fd) => {
        setSaved(String(fd.get('name') ?? '').trim());
        action(fd);
      }}
      className="mt-8 flex flex-col gap-4"
      noValidate
    >
      <h3 className="text-destacado font-bold">{t('add')}</h3>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && <Notice tone="exito">{t('itemAdded', { name: saved })}</Notice>}
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField name="name" label={t('itemName')} maxLength={80} autoComplete="off" required />
        <TextField name="quantity" label={t('itemQuantity')} maxLength={30} autoComplete="off" />
        <Select
          name="store"
          label={t('itemStore')}
          options={[
            { value: 'tianguis', label: ts('tianguis') },
            { value: 'super', label: ts('super') },
          ]}
        />
      </div>
      <div>
        <Button type="submit" variant="secundario" pending={pending}>
          {t('add')}
        </Button>
      </div>
    </form>
  );
}
