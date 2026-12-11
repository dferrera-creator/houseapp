'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui';
import { cambiarNombresMenores, desactivarEnlace, regenerarEnlace } from './enlace-actions';

/** El enlace de solo lectura de la familia: copiar, renovar, desactivar y decidir si salen nombres de menores. */
export function EnlaceCompartido({ url, showKids }: { url: string | null; showKids: boolean }) {
  const t = useTranslations('share');
  const [copied, setCopied] = useState(false);

  if (!url) {
    return (
      <section aria-labelledby="enlace-titulo" className="mt-6">
        <h2 id="enlace-titulo" className="font-bold">
          {t('title')}
        </h2>
        <p className="mt-1 text-niebla">{t('none')}</p>
        <form action={regenerarEnlace} className="mt-2">
          <Button type="submit" variant="secundario">
            {t('create')}
          </Button>
        </form>
      </section>
    );
  }
  return (
    <section aria-labelledby="enlace-titulo" className="mt-6">
      <h2 id="enlace-titulo" className="font-bold">
        {t('title')}
      </h2>
      <p className="mt-1 text-niebla">{t('lead')}</p>
      <p className="mt-2 break-all rounded-base bg-agua px-3 py-2 text-ayuda" data-testid="enlace-url">
        {url}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secundario"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? t('copied') : t('copy')}
        </Button>
        <form action={regenerarEnlace}>
          <Button type="submit" variant="discreto">
            {t('regenerate')}
          </Button>
        </form>
        <form action={desactivarEnlace}>
          <Button type="submit" variant="discreto">
            {t('deactivate')}
          </Button>
        </form>
      </div>
      <form action={cambiarNombresMenores} className="mt-3 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-3">
          <input type="checkbox" name="show" defaultChecked={showKids} className="size-6 accent-pino" />
          <span>{t('showKids')}</span>
        </label>
        <Button type="submit" variant="discreto">
          {t('save')}
        </Button>
      </form>
      <p className="mt-1 text-ayuda text-niebla">{t('kidsHint')}</p>
    </section>
  );
}
