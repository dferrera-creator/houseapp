import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { createClient } from '@/lib/supabase/server';
import { AceptarForm } from './AceptarForm';

export default async function InvitacionPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTranslations('invitation');
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data } = await supabase.rpc('get_invitation_preview', { p_token: token });
  const preview = (data as { household_name: string; member_name: string }[] | null)?.[0];

  if (!preview) {
    return (
      <AppShell signedIn={Boolean(user)}>
        <h1 className="text-titulo-2">{t('invalidTitle')}</h1>
        <p className="mt-3 text-niebla">{t('invalid')}</p>
      </AppShell>
    );
  }

  return (
    <AppShell signedIn={Boolean(user)}>
      <h1 className="text-titulo-2">{t('title', { household: preview.household_name })}</h1>
      <p className="mb-8 mt-3 text-niebla">{t('lead', { name: preview.member_name })}</p>
      {user ? (
        <AceptarForm token={token} />
      ) : (
        <Link
          href={`/entrar?siguiente=${encodeURIComponent(`/invitacion/${token}`)}`}
          className="inline-flex min-h-11 items-center rounded-base bg-cempasuchil px-5 py-2 font-semibold text-tinta hover:brightness-95"
        >
          {t('signIn')}
        </Link>
      )}
    </AppShell>
  );
}
