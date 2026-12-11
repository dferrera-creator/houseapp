'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useOptimistic, useState, useTransition } from 'react';
import { Button, Notice, Select, TextField } from '@/components/ui';
import { agregarBasicos, agregarProducto, marcarFalta, quitarProducto, type DespensaState } from './actions';

export function ProductoFila({ id, name, missing, canEdit }: { id: string; name: string; missing: boolean; canEdit: boolean }) {
  const t = useTranslations('pantry');
  const [isMissing, setMissing] = useOptimistic(missing, (_: boolean, v: boolean) => v);
  const [, start] = useTransition();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
      <span className="min-w-0 flex-1 basis-36">
        {name}
        <span className={`ms-2 text-ayuda ${isMissing ? 'font-semibold text-jamaica-texto' : 'text-niebla'}`}>
          {isMissing ? t('missing') : t('have')}
        </span>
      </span>
      {canEdit && (
        <div className="flex items-center gap-1">
          <Button
            variant="secundario"
            aria-label={isMissing ? t('markHave', { name }) : t('markMissing', { name })}
            onClick={() =>
              start(async () => {
                setMissing(!isMissing);
                await marcarFalta(id, !isMissing);
              })
            }
          >
            {isMissing ? t('have') : t('missing')}
          </Button>
          <Button variant="discreto" aria-label={t('removeItem', { name })} onClick={() => start(async () => void (await quitarProducto(id)))}>
            {t('remove')}
          </Button>
        </div>
      )}
    </li>
  );
}

export function AgregarProducto() {
  const t = useTranslations('pantry');
  const ts = useTranslations('stores');
  const [state, action, pending] = useActionState<DespensaState, FormData>(agregarProducto, {});
  const [seen, setSeen] = useState(state);
  const [round, setRound] = useState(0);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) setRound((n) => n + 1);
  }
  return (
    <form key={round} action={action} className="mt-8 flex flex-col gap-4" noValidate>
      <h3 className="text-destacado font-bold">{t('add')}</h3>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && state.message && <Notice tone="exito">{state.message}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label={t('itemName')} maxLength={80} autoComplete="off" required />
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

export function AgregarBasicos() {
  const t = useTranslations('pantry');
  const [state, action, pending] = useActionState<DespensaState, FormData>(agregarBasicos, {});
  return (
    <form action={action} className="mt-4 flex flex-col gap-3">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && state.message && <Notice tone="exito">{state.message}</Notice>}
      <div>
        <Button type="submit" variant="primario" pending={pending}>
          {t('addBasics')}
        </Button>
      </div>
    </form>
  );
}
