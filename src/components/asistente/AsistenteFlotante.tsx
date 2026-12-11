'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Chat } from './Chat';

/** Chatbot flotante: disponible en todas las pantallas con sesión, menos en la sección del asistente. */
export function AsistenteFlotante() {
  const t = useTranslations('assistant');
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (pathname === '/asistente') return null;

  return (
    <div className="fixed right-4 bottom-20 z-40 lg:bottom-4 flex flex-col items-end gap-2">
      {open && (
        <section
          aria-label={t('title')}
          className="rounded-base border-pino bg-papel text-tinta flex h-[min(32rem,calc(100dvh-7rem))] w-[min(24rem,calc(100vw-2rem))] flex-col border-2 shadow-lg"
        >
          <header className="border-pino/30 flex items-center justify-between gap-2 border-b px-3 py-2">
            <h2 className="text-destacado text-pino font-bold">{t('title')}</h2>
            <Link href="/asistente" className="text-ayuda text-pino font-semibold underline">
              {t('openFull')}
            </Link>
          </header>
          <div className="min-h-0 flex-1">
            <Chat compact />
          </div>
        </section>
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="bg-cempasuchil text-tinta inline-flex min-h-12 items-center rounded-full px-5 font-semibold shadow-lg hover:brightness-95"
      >
        {open ? t('close') : t('open')}
      </button>
    </div>
  );
}
