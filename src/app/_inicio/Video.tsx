'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Icon } from '@/components/ui';

const VIDEO_ID = 'fV6HabpwO2A';

/** El video carga solo al tocarlo: la página abre rápido y no se contacta a YouTube antes de que la persona quiera verlo. */
export function Video() {
  const t = useTranslations('home.video');
  const [on, setOn] = useState(false);
  return (
    <div className="aspect-video w-full overflow-hidden rounded-3xl bg-pino shadow-[0_20px_50px_-24px_rgba(15,76,69,.6)]">
      {on ? (
        <iframe
          title={t('title')}
          src={`https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="size-full border-0"
        />
      ) : (
        <button type="button" onClick={() => setOn(true)} className="group flex size-full flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_30%_20%,#1c6b61,#0f4c45_60%)] px-4 text-white">
          <span className="flex size-16 items-center justify-center rounded-full bg-cempasuchil text-tinta transition-transform group-hover:scale-105 sm:size-20">
            <Icon name="play" size={34} />
          </span>
          <span className="font-titulo text-destacado font-bold">{t('play')}</span>
          <span className="text-ayuda text-white/80">{t('hint')}</span>
        </button>
      )}
    </div>
  );
}
