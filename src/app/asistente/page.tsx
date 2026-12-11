import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { Chat } from '@/components/asistente/Chat';
import { getMyHousehold } from '@/lib/household';

export default async function AsistentePage() {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');
  if (household.myRole === 'staff') redirect('/lista');

  const t = await getTranslations('assistant');
  const available = Boolean(process.env.ANTHROPIC_API_KEY);
  return (
    <AppShell signedIn current="asistente">
      <h1 className="text-titulo-2">{t('title')}</h1>
      <p className="text-niebla mt-2">{t('lead')}</p>
      {available ? (
        <Chat />
      ) : (
        <p className="rounded-base bg-agua mt-6 px-4 py-3">{t('errors.unavailable')}</p>
      )}
    </AppShell>
  );
}
