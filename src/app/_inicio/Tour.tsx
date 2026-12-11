'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Icon, IconBadge, Pill, type IconName, type Tint } from '@/components/ui';

const STEPS = [
  { id: 'plan', icon: 'home', tint: 'pino' },
  { id: 'lista', icon: 'cart', tint: 'verde' },
  { id: 'calendario', icon: 'calendar', tint: 'azul' },
  { id: 'finanzas', icon: 'wallet', tint: 'ambar' },
  { id: 'tareas', icon: 'checkCircle', tint: 'morado' },
  { id: 'mascotas', icon: 'paw', tint: 'rosa' },
] as const satisfies readonly { id: string; icon: IconName; tint: Tint }[];

type Id = (typeof STEPS)[number]['id'];

/** Maqueta sencilla de cada pantalla: solo dibujo, no lleva datos reales. */
function Mock({ id }: { id: Id }) {
  const t = useTranslations('home.tour.mock');
  const row = 'flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 shadow-sm';
  if (id === 'plan')
    return (
      <div className="flex flex-col gap-2">
        {(['one', 'two', 'three'] as const).map((k, i) => (
          <div key={k} className={row}>
            <span className="flex items-center gap-2 font-semibold">
              <Icon name="checkCircle" size={18} className={i < 2 ? 'text-nopal-texto' : 'text-niebla'} />
              {t(`plan.${k}`)}
            </span>
            <Pill tone={i < 2 ? 'ok' : 'neutro'}>{t(i < 2 ? 'done' : 'todo')}</Pill>
          </div>
        ))}
      </div>
    );
  if (id === 'lista')
    return (
      <div className="flex flex-col gap-2">
        {(['one', 'two', 'three', 'four'] as const).map((k, i) => (
          <div key={k} className={row}>
            <span className="flex items-center gap-2">
              <span className={`size-5 rounded-md border-2 ${i === 0 ? 'border-nopal bg-nopal' : 'border-niebla'}`} aria-hidden="true" />
              <span className={i === 0 ? 'text-niebla line-through' : 'font-semibold'}>{t(`lista.${k}`)}</span>
            </span>
            <span className="text-ayuda text-niebla">{t(`lista.qty${i + 1}`)}</span>
          </div>
        ))}
      </div>
    );
  if (id === 'calendario')
    return (
      <div className="grid grid-cols-7 gap-1 text-center text-ayuda">
        {Array.from({ length: 28 }, (_, i) => (
          <span key={i} className={`flex aspect-square items-center justify-center rounded-lg ${i === 10 ? 'bg-pino font-bold text-white' : i === 4 || i === 17 || i === 22 ? 'bg-[#e4eef6] font-semibold text-[#2a5f8c]' : i === 13 ? 'bg-[#fdf0d8] font-semibold text-[#7a4f04]' : 'bg-white'}`}>
            {i + 1}
          </span>
        ))}
      </div>
    );
  if (id === 'finanzas')
    return (
      <div className="flex flex-col gap-2">
        <div className={row}>
          <span className="flex items-center gap-2 font-semibold text-nopal-texto"><Icon name="arrowUp" size={18} />{t('finanzas.income')}</span>
          <span className="font-bold text-nopal-texto">{t('finanzas.incomeAmount')}</span>
        </div>
        <div className={row}>
          <span className="flex items-center gap-2 font-semibold text-jamaica-texto"><Icon name="arrowDown" size={18} />{t('finanzas.expense')}</span>
          <span className="font-bold text-jamaica-texto">{t('finanzas.expenseAmount')}</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-white" aria-hidden="true"><div className="h-full w-2/3 rounded-full bg-nopal" /></div>
      </div>
    );
  if (id === 'tareas')
    return (
      <div className="flex flex-col gap-2">
        {(['one', 'two', 'three'] as const).map((k, i) => (
          <div key={k} className={row}>
            <span className="font-semibold">{t(`tareas.${k}`)}</span>
            <span className={`size-6 rounded-full ${['bg-[#6a3f9c]', 'bg-[#2a5f8c]', 'bg-[#a44a24]'][i]}`} aria-hidden="true" />
          </div>
        ))}
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      <div className={row}>
        <span className="flex items-center gap-2 font-semibold"><IconBadge name="dog" tint="rosa" size={32} />{t('mascotas.name')}</span>
        <Pill tone="alerta">{t('mascotas.soon')}</Pill>
      </div>
      <div className={row}>
        <span className="flex items-center gap-2 font-semibold"><Icon name="pill" size={18} className="text-niebla" />{t('mascotas.care')}</span>
        <span className="text-ayuda text-niebla">{t('mascotas.date')}</span>
      </div>
    </div>
  );
}

export function Tour() {
  const t = useTranslations('home.tour');
  const [i, setI] = useState(0);
  const cur = STEPS[i]!;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-center">
      <div role="tablist" aria-label={t('label')} className="flex flex-wrap gap-2 lg:flex-col">
        {STEPS.map((s, n) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            id={`tour-tab-${s.id}`}
            aria-selected={n === i}
            aria-controls="tour-panel"
            tabIndex={n === i ? 0 : -1}
            onClick={() => setI(n)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); setI((n + 1) % STEPS.length); }
              if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); setI((n + STEPS.length - 1) % STEPS.length); }
            }}
            className={`flex min-h-11 items-center gap-3 rounded-2xl px-3 py-2 text-left font-semibold ${n === i ? 'bg-white shadow-[0_10px_28px_-14px_rgba(20,32,30,.25)]' : 'text-niebla hover:bg-white/60'}`}
          >
            <IconBadge name={s.icon} tint={s.tint} size={36} />
            <span>{t(`${s.id}.name`)}</span>
          </button>
        ))}
      </div>
      <div id="tour-panel" role="tabpanel" aria-labelledby={`tour-tab-${cur.id}`} className="rounded-3xl bg-agua p-5 sm:p-6">
        <h3 className="text-titulo-3">{t(`${cur.id}.title`)}</h3>
        <p className="mb-4 mt-1 text-niebla">{t(`${cur.id}.body`)}</p>
        <div aria-hidden="true"><Mock id={cur.id} /></div>
      </div>
    </div>
  );
}
