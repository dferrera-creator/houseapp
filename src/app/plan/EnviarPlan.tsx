'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useEffect } from 'react';
import { Button, Notice } from '@/components/ui';
import { enviarPlan, type EnviarState } from './actions';

/** Último paso del ritual: quién lo recibe y el botón "Enviar plan" (el único cempasúchil de la pantalla). */
export function EnviarPlan({ weekStart, withEmail, without }: { weekStart: string; withEmail: string[]; without: string[] }) {
  const t = useTranslations('plan');
  const [state, action, pending] = useActionState<EnviarState, FormData>(enviarPlan, {});
  useEffect(() => {
    // El ritual terminó: la próxima vez se mide desde cero.
    if (state.sent && !state.error) sessionStorage.removeItem('ritual:inicio');
  }, [state]);

  return (
    <form
      className="mt-6 flex flex-col gap-4"
      action={(fd) => {
        const started = Number(sessionStorage.getItem('ritual:inicio'));
        fd.set('elapsed', started ? String(Math.max(0, Date.now() - started)) : '');
        action(fd);
      }}
    >
      <input type="hidden" name="week" value={weekStart} />
      <div>
        <h2 className="font-bold">{t('recipientsTitle')}</h2>
        <p className="mt-1">{withEmail.length > 0 ? withEmail.join(', ') : t('recipientsNone')}</p>
        {without.length > 0 && withEmail.length > 0 && <p className="mt-1 text-niebla">{t('noEmail', { names: without.join(', ') })}</p>}
      </div>

      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.sent && !state.error && (
        <Notice tone="exito">
          <strong>{t('sent')}</strong>
          {` ${state.sent.count > 0 ? t('sentTo', { n: state.sent.count, names: state.sent.names.join(', ') }) : t('sentNobody')}`}
        </Notice>
      )}

      <div>
        <Button type="submit" variant="accion" pending={pending}>
          {state.sent ? t('again') : t('send')}
        </Button>
      </div>
    </form>
  );
}
