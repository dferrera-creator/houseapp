import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { Sparkline } from '@/components/Charts';
import { Card, Icon, IconBadge, Pill } from '@/components/ui';
import { createClient } from '@/lib/db/server';
import { getMyHousehold } from '@/lib/household';
import { age, KIND_STYLE, SPECIES_ICON, upcomingCare, weightSeries, type Kind, type PetRecord, type Species } from '@/lib/mascotas/care';
import { todayInTz, ymdToString } from '@/lib/onboarding/time';
import { MascotaDialog, QuitarMascotaDialog, QuitarRegistroDialog, RegistroDialog, type RegistroInicial } from '../Dialogs';
import { careText, edadTexto } from '../texto';

type Pet = {
  id: string; name: string; species: Species; breed: string | null; sex: 'macho' | 'hembra' | 'desconocido'; birth_date: string | null; color: string | null;
  neutered: boolean; microchip: string | null; vet_name: string | null; vet_phone: string | null; food: string | null; notes: string | null;
};

export default async function MascotaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations('pets');
  const fmt = await getFormatter();
  const supabase = await createClient();
  const { data: row } = await supabase
    .from('pets')
    .select('id, name, species, breed, sex, birth_date, color, neutered, microchip, vet_name, vet_phone, food, notes')
    .eq('household_id', household.id)
    .eq('id', id)
    .maybeSingle();
  if (!row) notFound();
  const pet = row as Pet;
  const today = ymdToString(todayInTz(new Date(), household.timezone));
  const canEdit = household.myRole !== 'staff';
  const { data: recRows } = await supabase
    .from('pet_records')
    .select('id, pet_id, kind, title, done_on, next_due, weight_grams, cost_cents, notes')
    .eq('household_id', household.id)
    .eq('pet_id', id)
    .order('done_on', { ascending: false });
  const records = (recRows ?? []) as PetRecord[];
  const care = upcomingCare(records, today);
  const series = weightSeries(records);
  const pill = { overdue: 'mal', soon: 'alerta', later: 'neutro' } as const;
  const money = (cents: number) => fmt.number(cents / 100, { style: 'currency', currency: 'MXN', maximumFractionDigits: cents % 100 === 0 ? 0 : 2 });
  const day = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const kg = (n: number) => fmt.number(n, { maximumFractionDigits: 1 });

  const petInit = {
    id: pet.id, name: pet.name, species: pet.species, sex: pet.sex, birth: pet.birth_date ?? '', breed: pet.breed ?? '', color: pet.color ?? '', neutered: pet.neutered,
    microchip: pet.microchip ?? '', vetName: pet.vet_name ?? '', vetPhone: pet.vet_phone ?? '', food: pet.food ?? '', notes: pet.notes ?? '',
  };
  const blankRecord = (kind: Kind): RegistroInicial => ({ id: null, kind, title: '', date: today, next: '', weight: '', cost: '', notes: '' });
  const facts: [string, string][] = [
    [t('profile.sex'), t(`sex.${pet.sex}`)],
    [t('profile.birth'), pet.birth_date ? day(pet.birth_date) : t('profile.none')],
    [t('profile.color'), pet.color || t('profile.none')],
    [t('profile.neutered'), pet.neutered ? t('profile.neuteredYes') : t('profile.neuteredNo')],
    [t('profile.microchip'), pet.microchip || t('profile.none')],
    [t('profile.food'), pet.food || t('profile.none')],
  ];

  return (
    <AppShell signedIn current="mascotas" role={household.myRole}>
      <Link href="/mascotas" className="inline-flex min-h-11 items-center gap-1 rounded-lg text-niebla hover:text-tinta">
        <Icon name="chevronLeft" size={18} />
        {t('back')}
      </Link>

      <header className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <IconBadge name={SPECIES_ICON[pet.species]} tint="rosa" size={72} className="!rounded-3xl" />
          <div className="min-w-0">
            <h1 className="truncate text-titulo-2">{pet.name}</h1>
            <p className="text-niebla">{[t(`species.${pet.species}`), pet.breed].filter(Boolean).join(' · ')}</p>
            <p className="text-ayuda text-niebla">{edadTexto(t, age(pet.birth_date, today))}</p>
          </div>
        </div>
        {canEdit && <RegistroDialog petId={pet.id} initial={blankRecord('vacuna')} trigger={t('record.add')} title={t('record.addTitle')} />}
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="flex flex-col gap-6">
          <Card>
            <h2 className="text-titulo-3">{t('profile.title')}</h2>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
              {facts.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-niebla">{k}</dt>
                  <dd className="min-w-0 break-words font-semibold">{v}</dd>
                </div>
              ))}
              <dt className="text-niebla">{t('profile.vet')}</dt>
              <dd className="min-w-0 break-words font-semibold">
                {pet.vet_name || pet.vet_phone ? (
                  <>
                    {pet.vet_name}
                    {pet.vet_phone && (
                      <a href={`tel:${pet.vet_phone.replace(/[^\d+]/g, '')}`} className="ml-2 inline-flex min-h-11 items-center gap-1 text-pino underline" aria-label={t('profile.call', { name: pet.vet_name || pet.vet_phone })}>
                        <Icon name="phone" size={16} />
                        {pet.vet_phone}
                      </a>
                    )}
                  </>
                ) : (
                  t('profile.none')
                )}
              </dd>
            </dl>
            {pet.notes && (
              <p className="mt-3 border-t border-[#eef1ef] pt-3">
                <span className="text-niebla">{`${t('profile.notes')}: `}</span>
                {pet.notes}
              </p>
            )}
            {canEdit && (
              <div className="mt-4 flex flex-wrap gap-2">
                <MascotaDialog initial={petInit} trigger={t('edit')} title={t('editTitle', { name: pet.name })} variant="secundario" today={today} />
                <QuitarMascotaDialog id={pet.id} name={pet.name} />
              </div>
            )}
          </Card>

          <Card>
            <h2 className="text-titulo-3">{t('weight.title')}</h2>
            {series.length >= 2 ? (
              <div className="mt-3">
                <Sparkline points={series.map((s) => s.kg)} label={t('weight.chart', { name: pet.name })} />
                <p className="mt-1 text-niebla">{t('weight.latest', { kg: kg(series.at(-1)!.kg) })}</p>
              </div>
            ) : (
              <p className="mt-2 text-niebla">{series.length === 1 ? `${t('weight.latest', { kg: kg(series[0]!.kg) })}. ${t('weight.need')}` : t('weight.need')}</p>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <h2 className="text-titulo-3">{t('care.title')}</h2>
            {care.length === 0 ? (
              <p className="mt-2 text-niebla">{t('care.none')}</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {care.map((c) => (
                  <li key={c.record.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <IconBadge name={KIND_STYLE[c.record.kind].icon} tint={KIND_STYLE[c.record.kind].tint} />
                    <div className="min-w-32 flex-1">
                      <p className="font-semibold">{c.record.title}</p>
                      <p className="text-ayuda text-niebla">{`${day(c.due)} · ${careText(t, c.days)}`}</p>
                    </div>
                    <Pill tone={pill[c.state]}>{t(`care.state.${c.state}`)}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="text-titulo-3">{t('history.title')}</h2>
            {records.length === 0 ? (
              <p className="mt-2 text-niebla">{t('history.empty')}</p>
            ) : (
              <ol className="mt-3 flex flex-col">
                {records.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#eef1ef] py-3 first:border-t-0">
                    <IconBadge name={KIND_STYLE[r.kind].icon} tint={KIND_STYLE[r.kind].tint} />
                    <div className="min-w-40 flex-1">
                      <p className="font-semibold">{r.title}</p>
                      <p className="text-ayuda text-niebla">
                        {[
                          t(`kinds.${r.kind}`),
                          day(r.done_on),
                          r.kind === 'peso' && r.weight_grams ? t('history.weight', { kg: kg(r.weight_grams / 1000) }) : '',
                          r.cost_cents ? t('history.cost', { amount: money(r.cost_cents) }) : '',
                        ].filter(Boolean).join(' · ')}
                      </p>
                      {r.notes && <p className="text-ayuda">{r.notes}</p>}
                    </div>
                    {canEdit && (
                      <div className="flex gap-1">
                        <RegistroDialog
                          petId={pet.id}
                          initial={{ id: r.id, kind: r.kind, title: r.title, date: r.done_on, next: r.next_due ?? '', weight: r.weight_grams ? String(r.weight_grams / 1000) : '', cost: r.cost_cents ? String(r.cost_cents / 100) : '', notes: r.notes ?? '' }}
                          trigger={t('record.edit')}
                          triggerLabel={t('record.editAria', { title: r.title })}
                          title={t('record.editTitle')}
                          variant="discreto"
                        />
                        <QuitarRegistroDialog petId={pet.id} id={r.id} title={r.title} />
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
