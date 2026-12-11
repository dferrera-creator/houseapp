'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button, Notice, Select, TextField } from '@/components/ui';
import { completarOnboarding, type BienvenidaState } from './actions';

type Kid = { name: string; age: string };
type State = { step: number; size: number; kids: Kid[]; shop: 'tianguis' | 'super' | 'ambos'; planDay: number };

const TOTAL = 4;
const INITIAL: State = { step: 1, size: 4, kids: [], shop: 'ambos', planDay: 0 };

const noopSubscribe = () => () => {};

function readSaved(key: string): State | null {
  try {
    const saved = localStorage.getItem(key);
    return saved ? { ...INITIAL, ...JSON.parse(saved) } : null;
  } catch {
    return null; // sin almacenamiento disponible: se empieza de cero
  }
}

/** Se monta solo en el navegador para poder retomar lo contestado sin desajustes de hidratación. */
export function Wizard({ householdId }: { householdId: string }) {
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return mounted ? <WizardInner householdId={householdId} /> : null;
}

function WizardInner({ householdId }: { householdId: string }) {
  const t = useTranslations('onboarding');
  const td = useTranslations('days');
  const key = `onboarding:${householdId}`;
  const [saved] = useState(() => readSaved(key));
  const [s, setS] = useState<State>(saved ?? INITIAL);
  const [error, setError] = useState<string | undefined>();
  const [state, action, pending] = useActionState<BienvenidaState, FormData>(completarOnboarding, {});
  const heading = useRef<HTMLHeadingElement>(null);
  const visitStart = useRef(0);
  const resumed = saved !== null;

  useEffect(() => {
    visitStart.current = Date.now();
  }, []);

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(s));
  }, [key, s]);

  // Al cambiar de pregunta, el foco va al título para lectores de pantalla y teclado.
  useEffect(() => {
    heading.current?.focus();
  }, [s.step]);

  const maxKids = s.size - 1;
  const set = (patch: Partial<State>) => {
    setError(undefined);
    setS((prev) => ({ ...prev, ...patch }));
  };

  function next() {
    if (s.step === 2) {
      if (s.kids.length > maxKids) return setError(t('errors.tooMany', { size: s.size }));
      const bad = s.kids.find((k) => k.name.trim() === '' );
      if (bad) return setError(t('errors.childName'));
      const noAge = s.kids.find((k) => k.age === '');
      if (noAge) return setError(noAge.name.trim() ? t('errors.childAge', { name: noAge.name.trim() }) : t('errors.childAgeUnnamed'));
    }
    set({ step: s.step + 1 });
  }

  function buildPayload() {
    return JSON.stringify({
      size: s.size,
      kids: s.kids.map((k) => ({ name: k.name.trim(), age: Number(k.age) })),
      shop: s.shop,
      planDay: s.planDay,
      elapsedMs: Math.max(0, Date.now() - visitStart.current),
      resumed,
    });
  }

  const titles = [t('size.title'), t('kids.title'), t('shop.title'), t('day.title')];
  const leads = [t('size.lead'), t('kids.lead'), t('shop.lead'), t('day.lead')];

  return (
    <form
      action={(fd) => {
        if (s.step < TOTAL) return next();
        fd.set('payload', buildPayload());
        action(fd);
      }}
      onSubmit={(e) => {
        if (s.step < TOTAL) {
          e.preventDefault();
          next();
        }
      }}
      className="flex max-w-xl flex-col gap-6"
      noValidate
    >
      <div>
        <p className="text-ayuda text-niebla" id="progreso">
          {t('progress', { step: s.step, total: TOTAL })}
        </p>
        <div className="mt-2 flex gap-1.5" aria-hidden="true">
          {Array.from({ length: TOTAL }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < s.step ? 'bg-pino' : 'bg-agua'}`} />
          ))}
        </div>
      </div>

      <div>
        <h1 ref={heading} tabIndex={-1} aria-describedby="progreso" className="text-titulo-2 outline-none">
          {titles[s.step - 1]}
        </h1>
        <p className="mt-3 text-niebla">{leads[s.step - 1]}</p>
      </div>

      {s.step === 1 && (
        <div className="flex items-center gap-4">
          <Button variant="secundario" aria-label={t('size.less')} disabled={s.size <= 1} onClick={() => set({ size: s.size - 1 })}>
            {'−'}
          </Button>
          <output className="min-w-40 text-center font-titulo text-titulo-3 font-bold" aria-live="polite">
            {t('size.count', { count: s.size })}
          </output>
          <Button variant="secundario" aria-label={t('size.more')} disabled={s.size >= 20} onClick={() => set({ size: s.size + 1 })}>
            {'+'}
          </Button>
        </div>
      )}

      {s.step === 2 && (
        <div className="flex flex-col gap-5">
          {s.kids.map((k, i) => (
            <fieldset key={i} className="flex flex-col gap-3 border-s-4 border-agua ps-4">
              <legend className="sr-only">{t('kids.rowLabel', { n: i + 1 })}</legend>
              <TextField
                label={t('kids.name')}
                value={k.name}
                maxLength={60}
                autoComplete="off"
                autoFocus={i === s.kids.length - 1 && k.name === ''}
                onChange={(e) => set({ kids: s.kids.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
              />
              <Select
                label={t('kids.age')}
                value={k.age}
                onChange={(e) => set({ kids: s.kids.map((x, j) => (j === i ? { ...x, age: e.target.value } : x)) })}
                options={[
                  { value: '', label: t('kids.agePlaceholder') },
                  ...Array.from({ length: 18 }, (_, n) => ({ value: String(n), label: t('kids.ageOption', { n }) })),
                ]}
              />
              <div>
                <Button variant="discreto" onClick={() => set({ kids: s.kids.filter((_, j) => j !== i) })}>
                  {k.name.trim() ? t('kids.remove', { name: k.name.trim() }) : t('kids.removeUnnamed')}
                </Button>
              </div>
            </fieldset>
          ))}
          <div>
            <Button
              variant="secundario"
              disabled={s.kids.length >= Math.min(maxKids, 12)}
              onClick={() => set({ kids: [...s.kids, { name: '', age: '' }] })}
            >
              {t('kids.add')}
            </Button>
          </div>
        </div>
      )}

      {s.step === 3 && (
        <Choices
          legend={t('shop.title')}
          value={s.shop}
          onChange={(v) => set({ shop: v as State['shop'] })}
          options={(['tianguis', 'super', 'ambos'] as const).map((v) => ({ value: v, label: t(`shop.${v}`), hint: t(`shop.${v}Hint`) }))}
        />
      )}

      {s.step === 4 && (
        <Choices
          legend={t('day.title')}
          value={String(s.planDay)}
          onChange={(v) => set({ planDay: Number(v) })}
          columns
          options={[1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: String(d), label: td(String(d)) }))}
        />
      )}

      {(error || state.error) && <Notice tone="error">{error ?? state.error}</Notice>}

      <div className="flex flex-wrap items-center gap-3">
        {s.step < TOTAL ? (
          <Button type="submit" variant="accion">
            {t('next')}
          </Button>
        ) : (
          <Button type="submit" variant="accion" pending={pending}>
            {t('finish')}
          </Button>
        )}
        {s.step > 1 && (
          <Button variant="discreto" onClick={() => set({ step: s.step - 1 })}>
            {t('back')}
          </Button>
        )}
      </div>
    </form>
  );
}

function Choices({
  legend,
  value,
  onChange,
  options,
  columns = false,
}: {
  legend: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; hint?: string }[];
  columns?: boolean;
}) {
  return (
    <fieldset className={columns ? 'grid grid-cols-2 gap-3' : 'flex flex-col gap-3'}>
      <legend className="sr-only">{legend}</legend>
      {options.map((o) => (
        <label
          key={o.value}
          className={`flex min-h-14 cursor-pointer items-start gap-3 rounded-base border-2 px-4 py-3 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-pino ${
            value === o.value ? 'border-pino bg-agua' : 'border-niebla bg-papel'
          }`}
        >
          <input
            type="radio"
            name="choice"
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
            className="mt-1 size-5 accent-pino"
          />
          <span className="flex flex-col">
            <span className="font-semibold">{o.label}</span>
            {o.hint && <span className="text-ayuda text-niebla">{o.hint}</span>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
