'use client';

import { useTranslations } from 'next-intl';
import { useActionState, useState } from 'react';
import { Button, Checkbox, Dialog, Notice, Select, SubmitButton, TextField } from '@/components/ui';
import { KINDS, SPECIES, type Kind } from '@/lib/mascotas/care';
import { guardarMascota, guardarRegistro, quitarMascota, quitarRegistro, type MascotaState } from './actions';

export type MascotaInicial = {
  id: string | null; name: string; species: (typeof SPECIES)[number]; sex: 'macho' | 'hembra' | 'desconocido'; birth: string; breed: string;
  color: string; neutered: boolean; microchip: string; vetName: string; vetPhone: string; food: string; notes: string;
};

function useDone(state: MascotaState, onDone: () => void) {
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) onDone();
  }
}

export function MascotaDialog({ initial, trigger, title, variant = 'accion', today }: { initial: MascotaInicial; trigger: string; title: string; variant?: 'accion' | 'secundario'; today: string }) {
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>{trigger}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title} closeLabel={tc('close')}>
        {open && <MascotaForm initial={initial} today={today} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

function MascotaForm({ initial, today, onDone }: { initial: MascotaInicial; today: string; onDone: () => void }) {
  const t = useTranslations('pets');
  const [state, action, pending] = useActionState<MascotaState, FormData>(guardarMascota.bind(null, initial.id), {});
  useDone(state, onDone);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <TextField name="name" label={t('fields.name')} defaultValue={initial.name} maxLength={40} autoComplete="off" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select name="species" label={t('fields.species')} defaultValue={initial.species} options={SPECIES.map((s) => ({ value: s, label: t(`species.${s}`) }))} />
        <Select name="sex" label={t('fields.sex')} defaultValue={initial.sex} options={(['macho', 'hembra', 'desconocido'] as const).map((s) => ({ value: s, label: t(`sex.${s}`) }))} />
      </div>
      <TextField name="breed" label={t('fields.breed')} defaultValue={initial.breed} maxLength={60} autoComplete="off" />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="birth" type="date" label={t('fields.birth')} defaultValue={initial.birth} max={today} />
        <TextField name="color" label={t('fields.color')} defaultValue={initial.color} maxLength={40} autoComplete="off" />
      </div>
      <Checkbox name="neutered" label={t('fields.neutered')} defaultChecked={initial.neutered} />
      <TextField name="microchip" label={t('fields.microchip')} defaultValue={initial.microchip} maxLength={40} autoComplete="off" />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="vetName" label={t('fields.vetName')} defaultValue={initial.vetName} maxLength={80} autoComplete="off" />
        <TextField name="vetPhone" type="tel" label={t('fields.vetPhone')} defaultValue={initial.vetPhone} maxLength={30} autoComplete="off" />
      </div>
      <TextField name="food" label={t('fields.food')} defaultValue={initial.food} maxLength={120} autoComplete="off" />
      <TextField name="notes" label={t('fields.notes')} defaultValue={initial.notes} maxLength={500} autoComplete="off" />
      <Button type="submit" variant="primario" pending={pending}>{t('save')}</Button>
    </form>
  );
}

export function QuitarMascotaDialog({ id, name }: { id: string; name: string }) {
  const t = useTranslations('pets');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="discreto" onClick={() => setOpen(true)}>{t('remove')}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('removeTitle', { name })} closeLabel={tc('cancel')}>
        <p>{t('removeConfirm')}</p>
        <form action={quitarMascota.bind(null, id)} className="mt-4">
          <SubmitButton variant="primario">{t('remove')}</SubmitButton>
        </form>
      </Dialog>
    </>
  );
}

export type RegistroInicial = { id: string | null; kind: Kind; title: string; date: string; next: string; weight: string; cost: string; notes: string };

export function RegistroDialog({ petId, initial, trigger, triggerLabel, title, variant = 'accion' }: {
  petId: string; initial: RegistroInicial; trigger: string; triggerLabel?: string; title: string; variant?: 'accion' | 'discreto' | 'secundario';
}) {
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)} aria-label={triggerLabel}>{trigger}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title} closeLabel={tc('close')}>
        {open && <RegistroForm petId={petId} initial={initial} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

function RegistroForm({ petId, initial, onDone }: { petId: string; initial: RegistroInicial; onDone: () => void }) {
  const t = useTranslations('pets');
  const [state, action, pending] = useActionState<MascotaState, FormData>(guardarRegistro.bind(null, petId, initial.id), {});
  const [kind, setKind] = useState<Kind>(initial.kind);
  useDone(state, onDone);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Select name="kind" label={t('record.kind')} value={kind} onChange={(e) => setKind(e.target.value as Kind)} options={KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))} />
      <TextField name="title" label={t('record.title')} hint={t('record.titleHint')} defaultValue={initial.title} maxLength={80} autoComplete="off" required />
      <TextField name="date" type="date" label={t('record.date')} defaultValue={initial.date} required />
      {kind === 'peso' && <TextField name="weight" label={t('record.weight')} inputMode="decimal" defaultValue={initial.weight} autoComplete="off" required />}
      <TextField name="next" type="date" label={t('record.next')} hint={t('record.nextHint')} defaultValue={initial.next} />
      <TextField name="cost" label={t('record.cost')} inputMode="decimal" defaultValue={initial.cost} autoComplete="off" />
      <TextField name="notes" label={t('record.notes')} defaultValue={initial.notes} maxLength={300} autoComplete="off" />
      <Button type="submit" variant="primario" pending={pending}>{t('record.save')}</Button>
    </form>
  );
}

export function QuitarRegistroDialog({ petId, id, title }: { petId: string; id: string; title: string }) {
  const t = useTranslations('pets.record');
  const tc = useTranslations('common');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="discreto" onClick={() => setOpen(true)} aria-label={t('removeAria', { title })}>{t('remove')}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('removeTitle')} closeLabel={tc('cancel')}>
        <p>{t('removeConfirm')}</p>
        <form action={quitarRegistro.bind(null, petId, id)} className="mt-4">
          <SubmitButton variant="primario">{t('remove')}</SubmitButton>
        </form>
      </Dialog>
    </>
  );
}
