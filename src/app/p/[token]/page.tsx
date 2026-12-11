import { createClient } from '@supabase/supabase-js';
import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { PlanVista } from '@/components/PlanVista';
import { env } from '@/lib/env';
import { addDays, parseYmd, ymdToString } from '@/lib/onboarding/time';
import type { PlanSnapshot } from '@/lib/ritual/plan-email';
import { allow } from '@/lib/share/ratelimit';
import { hashToken, TOKEN_FORMAT } from '@/lib/share/token';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

type Shared = { household: string; week_start: string | null; sent_at: string | null; plan: PlanSnapshot | null };

/** Plan de la familia, sin iniciar sesión: solo lectura, con un enlace que se puede desactivar. */
export default async function PlanCompartido({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTranslations('share');
  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'desconocida';
  if (!allow(`p:${ip}`)) {
    return (
      <main id="contenido" className="mx-auto max-w-2xl px-4 py-10">
        <p role="alert">{t('tooMany')}</p>
      </main>
    );
  }
  if (!TOKEN_FORMAT.test(token)) notFound();

  const e = env();
  const supabase = createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await supabase.rpc('get_shared_plan', { p_token_hash: hashToken(token) });
  if (!data) notFound();
  const shared = data as Shared;

  const fmt = await getFormatter();
  const short = (d: string) => fmt.dateTime(new Date(`${d}T12:00:00Z`), { day: 'numeric', month: 'long', timeZone: 'UTC' });
  return (
    <main id="contenido" className="mx-auto max-w-2xl px-4 py-8">
      <p className="text-ayuda text-niebla">{t('readOnly')}</p>
      <h1 className="mt-1 text-titulo-2">{t('viewTitle', { household: shared.household })}</h1>
      {shared.plan && shared.week_start && shared.sent_at ? (
        <>
          <p className="mt-2 font-semibold">
            {t('weekOf', { from: short(shared.week_start), to: short(ymdToString(addDays(parseYmd(shared.week_start), 6))) })}
          </p>
          <p className="text-ayuda text-niebla">
            {t('sentOn', { date: fmt.dateTime(new Date(shared.sent_at), { day: 'numeric', month: 'long' }) })}
          </p>
          <PlanVista plan={shared.plan} />
        </>
      ) : (
        <p className="mt-4 text-niebla">{t('noPlan')}</p>
      )}
    </main>
  );
}
