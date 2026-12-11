'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button, Notice } from '@/components/ui';
import { aceptarInvitacion, type AceptarState } from './actions';

export function AceptarForm({ token }: { token: string }) {
  const t = useTranslations('invitation');
  const [state, action, pending] = useActionState<AceptarState, FormData>(aceptarInvitacion.bind(null, token) as never, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Button type="submit" variant="accion" pending={pending}>
        {t('join')}
      </Button>
    </form>
  );
}
