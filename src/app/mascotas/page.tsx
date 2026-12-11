import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { Card, Icon, IconBadge, PageHeader, Pill } from '@/components/ui';
import { createClient } from '@/lib/db/server';
import { getMyHousehold } from '@/lib/household';
import { age, SPECIES_ICON, upcomingCare, type PetRecord, type Species } from '@/lib/mascotas/care';
import { todayInTz, ymdToString } from '@/lib/onboarding/time';
import { MascotaDialog, type MascotaInicial } from './Dialogs';
import { careText, edadTexto } from './texto';

type Pet = { id: string; name: string; species: Species; breed: string | null; birth_date: string | null };

export default async function MascotasPage() {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');
  const t = await getTranslations('pets');
  const fmt = await getFormatter();
  const today = ymdToString(todayInTz(new Date(), household.timezone));
  const canEdit = household.myRole !== 'staff';
  const supabase = await createClient();
  const { data: petRows } = await supabase.from('pets').select('id, name, species, breed, birth_date').eq('household_id', household.id).order('created_at', { ascending: true });
  const pets = (petRows ?? []) as Pet[];
  const { data: recRows } = await supabase
    .from('pet_records')
    .select('id, pet_id, kind, title, done_on, next_due, weight_grams, cost_cents, notes')
    .eq('household_id', household.id)
  const care = upcomingCare((recRows ?? []) as PetRecord[], today);
  const byPet = new Map(pets.map((p) => [p.id, p]));
  const blank: MascotaInicial = { id: null, name: '', species: 'perro', sex: 'desconocido', birth: '', breed: '', color: '', neutered: false, microchip: '', vetName: '', vetPhone: '', food: '', notes: '' };
  const pill = { overdue: 'mal', soon: 'alerta', later: 'neutro' } as const;
  const dateLabel = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { day: 'numeric', month: 'long', timeZone: 'UTC' });

  return (
    <AppShell signedIn current="mascotas" role={household.myRole}>
      <PageHeader
        title={t('title')}
        lead={canEdit ? t('lead') : t('readOnly')}
        icon="paw"
        tint="rosa"
        action={canEdit ? <MascotaDialog initial={blank} trigger={t('add')} title={t('addTitle')} today={today} /> : undefined}
      />

      {pets.length === 0 ? (
        <Card className="mt-8 flex flex-col items-center gap-3 py-10 text-center">
          <IconBadge name="paw" tint="rosa" size={72} />
          <h2 className="text-titulo-3">{t('empty.title')}</h2>
          <p className="text-niebla">{t('empty.body')}</p>
        </Card>
      ) : (
        <>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pets.map((p) => {
              const mine = care.filter((c) => c.record.pet_id === p.id);
              const next = mine[0];
              return (
                <li key={p.id}>
                  <Link
                    href={`/mascotas/${p.id}`}
                    aria-label={t('open', { name: p.name })}
                    className="block rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(20,32,30,.05),0_10px_28px_-14px_rgba(20,32,30,.18)] transition-transform hover:-translate-y-0.5"
                  >
                    <div className="flex items-center gap-4">
                      <IconBadge name={SPECIES_ICON[p.species]} tint="rosa" size={64} className="!rounded-2xl" />
                      <div className="min-w-0">
                        <p className="truncate text-destacado font-bold">{p.name}</p>
                        <p className="truncate text-niebla">{[t(`species.${p.species}`), p.breed].filter(Boolean).join(' · ')}</p>
                        <p className="text-ayuda text-niebla">{edadTexto(t, age(p.birth_date, today))}</p>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#eef1ef] pt-3">
                      {next ? (
                        <>
                          <span className="min-w-0 truncate text-ayuda font-semibold">{next.record.title}</span>
                          <Pill tone={pill[next.state]}>{t(`care.state.${next.state}`)}</Pill>
                        </>
                      ) : (
                        <span className="text-ayuda text-niebla">{t('care.noneShort')}</span>
                      )}
                      <Icon name="chevronRight" size={18} className="text-niebla" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>

          <section className="mt-10" aria-labelledby="cuidados">
            <h2 id="cuidados" className="text-titulo-3">{t('care.all')}</h2>
            {care.length === 0 ? (
              <p className="mt-2 text-niebla">{t('care.none')}</p>
            ) : (
              <Card className="mt-3 !p-0">
                <ul className="divide-y divide-[#eef1ef]">
                  {care.map((c) => (
                    <li key={c.record.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                      <IconBadge name={SPECIES_ICON[byPet.get(c.record.pet_id)?.species ?? 'otro']} tint="rosa" />
                      <div className="min-w-40 flex-1">
                        <p className="font-semibold">{t('care.forPet', { pet: byPet.get(c.record.pet_id)?.name ?? '', title: c.record.title })}</p>
                        <p className="text-ayuda text-niebla">{`${dateLabel(c.due)} · ${careText(t, c.days)}`}</p>
                      </div>
                      <Pill tone={pill[c.state]}>{t(`care.state.${c.state}`)}</Pill>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </section>
        </>
      )}
    </AppShell>
  );
}
