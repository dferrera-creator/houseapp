'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button, Dialog, SubmitButton } from '@/components/ui';
import { quitarIntegrante } from './actions';

export function QuitarDialog({ memberId, name }: { memberId: string; name: string }) {
  const t = useTranslations('household');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="discreto" onClick={() => setOpen(true)} aria-label={`${t('remove')}: ${name}`}>
        {t('remove')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('removeConfirmTitle', { name })} closeLabel={tc('cancel')}>
        <p>{t('removeConfirm')}</p>
        <form action={quitarIntegrante.bind(null, memberId)} className="mt-4">
          <SubmitButton variant="primario">{t('remove')}</SubmitButton>
        </form>
      </Dialog>
    </>
  );
}
