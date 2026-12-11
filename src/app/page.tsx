import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { createClient } from '@/lib/supabase/server';

export default async function Home() {
  const t = await getTranslations('home');
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const href = user ? '/semana' : '/entrar';
  return (
    <AppShell signedIn={Boolean(user)}>
      <h1 className="text-titulo-1">{t('title')}</h1>
      <p className="mt-4 text-destacado text-niebla">{t('lead')}</p>
      <Link
        href={href}
        className="mt-8 inline-flex min-h-11 items-center rounded-base bg-cempasuchil px-5 py-2 font-semibold text-tinta hover:brightness-95"
      >
        {user ? t('goToHousehold') : t('cta')}
      </Link>
    </AppShell>
  );
}
