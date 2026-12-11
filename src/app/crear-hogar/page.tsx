import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { getMyHousehold } from '@/lib/household';
import { CrearHogarForm } from './CrearHogarForm';

export default async function CrearHogarPage() {
  const { household } = await getMyHousehold();
  if (household) redirect('/semana');
  const t = await getTranslations('createHousehold');
  return (
    <AppShell signedIn>
      <h1 className="text-titulo-2">{t('title')}</h1>
      <p className="mb-8 mt-3 text-niebla">{t('lead')}</p>
      <CrearHogarForm />
    </AppShell>
  );
}
