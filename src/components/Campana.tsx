'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { marcarLeidas } from '@/app/notificaciones/actions';
import { Icon, IconBadge, type IconName, type Tint } from '@/components/ui';

export type NoticeItem = { key: string; text: string; icon: IconName; tint: Tint; href: string; read: boolean; tone: 'mal' | 'alerta' | 'info' };

/** Campana con el número de avisos sin leer y un panel que los concentra. */
export function Campana({ items }: { items: NoticeItem[] }) {
  const t = useTranslations('bell');
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const btn = useRef<HTMLButtonElement>(null);
  const unread = items.filter((i) => !i.read);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const label = unread.length > 0 ? t('buttonUnread', { count: unread.length }) : t('button');
  return (
    <div className="fixed right-3 top-2 z-40 lg:left-[11.75rem] lg:right-auto lg:top-4">
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls="panel-avisos"
        onClick={() => setOpen((o) => !o)}
        className="relative z-20 inline-flex size-11 items-center justify-center rounded-full bg-white text-pino shadow-[0_2px_10px_-2px_rgba(20,32,30,.25)] hover:bg-agua"
      >
        <Icon name="bell" size={22} />
        {unread.length > 0 && (
          <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-jamaica px-1 text-[0.7rem] font-bold leading-5 text-white">
            {unread.length > 9 ? t('nine') : unread.length}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-0 bg-tinta/20 lg:bg-transparent" onClick={() => setOpen(false)} aria-hidden="true" />
          <section
            id="panel-avisos"
            aria-label={t('title')}
            className="fixed inset-x-3 top-16 z-10 flex max-h-[min(34rem,calc(100dvh-5rem))] flex-col overflow-hidden rounded-3xl bg-white shadow-[0_20px_60px_-12px_rgba(20,32,30,.45)] lg:inset-x-auto lg:left-64 lg:top-4 lg:w-[24rem]"
          >
            <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
              <h2 className="text-destacado font-bold">{t('title')}</h2>
              {unread.length > 0 && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => start(async () => { await marcarLeidas(unread.map((u) => u.key)); })}
                  className="min-h-11 rounded-lg px-2 font-semibold text-pino hover:bg-agua"
                >
                  {t('markAll')}
                </button>
              )}
            </div>
            {items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 pb-8 pt-4 text-center">
                <IconBadge name="checkCircle" tint="verde" size={56} />
                <p className="font-bold">{t('empty.title')}</p>
                <p className="text-niebla">{t('empty.body')}</p>
              </div>
            ) : (
              <ul className="overflow-y-auto overscroll-contain px-2 pb-3">
                {items.map((n) => (
                  <li key={n.key}>
                    <Link
                      href={n.href}
                      onClick={() => {
                        setOpen(false);
                        if (!n.read) void marcarLeidas([n.key]);
                      }}
                      className={`flex min-h-14 items-center gap-3 rounded-2xl px-2 py-2 hover:bg-papel ${n.read ? '' : 'bg-[#f1f8f5]'}`}
                    >
                      <IconBadge name={n.icon} tint={n.tint} />
                      <span className={`min-w-0 flex-1 ${n.read ? 'text-niebla' : 'font-semibold'}`}>{n.text}</span>
                      {!n.read && <span className="sr-only">{t('unread')}</span>}
                      {!n.read && <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${n.tone === 'mal' ? 'bg-jamaica' : n.tone === 'alerta' ? 'bg-cempasuchil' : 'bg-pino'}`} />}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
