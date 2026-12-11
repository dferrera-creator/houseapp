'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button, Notice, TextField } from '@/components/ui';
import { entrar, type EntrarState } from './actions';

export function EntrarForm({ siguiente, initialError }: { siguiente: string; initialError?: string }) {
  const t = useTranslations('auth');
  const [state, action, pending] = useActionState<EntrarState, FormData>(entrar, {
    step: 'email',
    email: '',
    siguiente,
    error: initialError,
  });

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="siguiente" value={state.siguiente} />
      {state.step === 'code' ? (
        <>
          <input type="hidden" name="email" value={state.email} />
          <Notice tone="info" title={t('codeSentTitle')}>
            <p>{t('codeSent', { email: state.email })}</p>
          </Notice>
          <TextField
            name="code"
            label={t('code')}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            required
            autoFocus
            error={state.error}
          />
          <Button type="submit" name="intent" value="verify" variant="accion" pending={pending}>
            {t('confirmCode')}
          </Button>
          <div className="-ms-2 flex flex-wrap gap-3">
            <Button type="submit" name="intent" value="request" variant="discreto" formNoValidate>
              {t('resendCode')}
            </Button>
            <Button type="submit" name="intent" value="change" variant="discreto" formNoValidate>
              {t('changeEmail')}
            </Button>
          </div>
        </>
      ) : (
        <>
          <TextField
            name="email"
            type="email"
            label={t('email')}
            placeholder={t('emailPlaceholder')}
            autoComplete="email"
            inputMode="email"
            defaultValue={state.email}
            required
            autoFocus
            error={state.error}
          />
          <Button type="submit" name="intent" value="request" variant="accion" pending={pending}>
            {t('sendCode')}
          </Button>
        </>
      )}
    </form>
  );
}
