'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState } from 'react';
import { Button, Dialog, Notice, TextField, useToast } from '@/components/ui';
import { crearInvitacion, type InvitarState } from './actions';

export function InvitarDialog({ memberId, memberName, hasPending }: { memberId: string; memberName: string; hasPending: boolean }) {
  const t = useTranslations('invite');
  const th = useTranslations('household');
  const tc = useTranslations('common');
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<InvitarState, FormData>(crearInvitacion.bind(null, memberId, memberName), {});

  async function copy() {
    if (!state.link) return;
    try {
      await navigator.clipboard.writeText(state.link);
      toast.show(t('copied'));
    } catch {
      document.getElementById(`enlace-${memberId}`)?.focus();
    }
  }

  return (
    <>
      <Button variant="secundario" onClick={() => setOpen(true)} aria-label={`${hasPending ? th('regenerateInvite') : th('invite')}: ${memberName}`}>
        {hasPending ? th('regenerateInvite') : th('invite')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('title', { name: memberName })} closeLabel={tc('close')}>
        <p className="text-niebla">{t('lead')}</p>
        {state.error && <Notice tone="error" className="mt-4">{state.error}</Notice>}
        {state.link ? (
          <div className="mt-4 flex flex-col gap-3">
            <TextField id={`enlace-${memberId}`} label={t('linkLabel')} value={state.link} readOnly onFocus={(e) => e.currentTarget.select()} />
            <div className="flex flex-wrap gap-3">
              <Button variant="primario" onClick={copy}>
                {t('copy')}
              </Button>
              <a
                className="inline-flex min-h-11 items-center justify-center rounded-base border-2 border-pino px-5 py-2 font-semibold text-pino hover:bg-agua"
                href={`https://wa.me/?text=${encodeURIComponent(t('whatsappText', { link: state.link }))}`}
                target="_blank"
                rel="noreferrer"
              >
                {t('whatsapp')}
              </a>
            </div>
          </div>
        ) : (
          <form action={action} className="mt-4 flex flex-col gap-4" noValidate>
            <TextField name="email" type="email" label={t('email', { name: memberName })} hint={t('emailHint')} autoComplete="off" />
            <Button type="submit" variant="primario" pending={pending}>
              {t('create')}
            </Button>
          </form>
        )}
      </Dialog>
    </>
  );
}
