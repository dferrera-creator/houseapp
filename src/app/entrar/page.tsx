import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { safeNext } from '@/lib/safe-redirect';
import { createClient } from '@/lib/supabase/server';
import { EntrarForm } from './EntrarForm';

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{ siguiente?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const siguiente = safeNext(sp.siguiente);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(siguiente);

  const t = await getTranslations('auth');
  return (
    <AppShell>
      <div className="max-w-md">
        <h1 className="text-titulo-2">{t('title')}</h1>
        <p className="mb-8 mt-3 text-niebla">{t('lead')}</p>
        <EntrarForm siguiente={siguiente} initialError={sp.error === 'enlace' ? t('errors.link') : undefined} />
      </div>
    </AppShell>
  );
}
