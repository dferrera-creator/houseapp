'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button, Notice } from '@/components/ui';
import { guardarAvisos, type AvisosState } from './enlace-actions';

/** Avisos que salen solos. Apagados por omisión (excepto el resumen del lunes): la persona decide. */
export function AjustesAvisos({ autoSend, mondaySummary }: { autoSend: boolean; mondaySummary: boolean }) {
  const t = useTranslations('notifications');
  const [state, action, pending] = useActionState<AvisosState, FormData>(guardarAvisos, {});
  return (
    <form action={action} className="mt-6 flex flex-col gap-3" aria-labelledby="avisos-titulo">
      <h2 id="avisos-titulo" className="font-bold">
        {t('title')}
      </h2>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="auto" defaultChecked={autoSend} className="mt-1 size-6 shrink-0 accent-pino" />
        <span>
          {t('autoSend')}
          <span className="block text-ayuda text-niebla">{t('autoSendHint')}</span>
        </span>
      </label>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="monday" defaultChecked={mondaySummary} className="mt-1 size-6 shrink-0 accent-pino" />
        <span>{t('mondaySummary')}</span>
      </label>
      {state.error && <Notice tone="error">{t('error')}</Notice>}
      {state.saved && <Notice tone="exito">{t('saved')}</Notice>}
      <div>
        <Button type="submit" variant="secundario" pending={pending}>
          {t('save')}
        </Button>
      </div>
    </form>
  );
}
