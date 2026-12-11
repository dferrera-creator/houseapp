import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { MembersPanel } from '@/components/MembersPanel';
import { getMyHousehold } from '@/lib/household';

export default async function HogarPage() {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');

  const t = await getTranslations('household');
  return (
    <AppShell signedIn current="hogar" role={household.myRole}>
      <h1 className="text-titulo-2">{household.name}</h1>
      <section aria-labelledby="integrantes" className="mt-8">
        <h2 id="integrantes" className="text-titulo-3">
          {t('membersTitle')}
        </h2>
        <MembersPanel household={household} lead={t('membersLead')} />
      </section>
    </AppShell>
  );
}
