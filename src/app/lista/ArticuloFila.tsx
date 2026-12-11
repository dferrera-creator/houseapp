'use client';

import { useTranslations } from 'next-intl';
import { useOptimistic, useTransition } from 'react';
import { Button } from '@/components/ui';
import type { Item } from '@/lib/ritual/data';
import { fijarSiempre, marcarArticulo, quitarArticulo } from './actions';

export function ArticuloFila({ item, canEdit }: { item: Item; canEdit: boolean }) {
  const t = useTranslations('list');
  const [checked, setChecked] = useOptimistic(item.checked, (_: boolean, v: boolean) => v);
  const [always, setAlways] = useOptimistic(item.recurring, (_: boolean, v: boolean) => v);
  const [, start] = useTransition();

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
      <label className="flex min-h-11 min-w-0 flex-1 basis-36 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-pino"
          checked={checked}
          disabled={!canEdit}
          aria-label={t('check', { name: item.name })}
          onChange={(e) => {
            const v = e.target.checked;
            start(async () => {
              setChecked(v);
              await marcarArticulo(item.id, v);
            });
          }}
        />
        <span className={checked ? 'text-niebla line-through decoration-1' : ''}>
          {item.name}
          {item.quantity && <span className="ms-2 text-niebla">{item.quantity}</span>}
        </span>
      </label>
      {canEdit ? (
        <div className="flex items-center gap-1">
          <Button
            variant="discreto"
            aria-pressed={always}
            aria-label={always ? t('alwaysToggleOff', { name: item.name }) : t('alwaysToggleOn', { name: item.name })}
            onClick={() =>
              start(async () => {
                setAlways(!always);
                await fijarSiempre(item.id, !always);
              })
            }
          >
            {always ? `✓ ${t('always')}` : t('always')}
          </Button>
          <Button
            variant="discreto"
            aria-label={t('removeItem', { name: item.name })}
            onClick={() => start(async () => void (await quitarArticulo(item.id)))}
          >
            {t('remove')}
          </Button>
        </div>
      ) : (
        always && <span className="text-ayuda text-niebla">{t('always')}</span>
      )}
    </li>
  );
}
