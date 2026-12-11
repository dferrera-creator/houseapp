import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { getMyHousehold, type Role } from '@/lib/household';
import { AgregarIntegrante } from './AgregarIntegrante';
import { InvitarDialog } from './InvitarDialog';

export default async function HogarPage() {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');

  const t = await getTranslations('household');
  const tr = await getTranslations('roles');
  const fmt = await getFormatter();
  const isAdmin = household.myRole === 'admin';
  const onlyMe = household.members.length === 1;

  return (
    <AppShell signedIn>
      <h1 className="text-titulo-2">{household.name}</h1>

      <section aria-labelledby="integrantes" className="mt-8">
        <h2 id="integrantes" className="text-titulo-3">
          {t('membersTitle')}
        </h2>
        <p className="mt-2 text-niebla">{t('membersLead')}</p>

        {onlyMe && isAdmin && <p className="mt-4 rounded-base bg-agua px-4 py-3">{t('empty')}</p>}

        <ul className="mt-5 flex flex-col divide-y divide-niebla/30">
          {household.members.map((m) => {
            const pending = household.pending.find((p) => p.member_id === m.id);
            const isMe = m.id === household.myMemberId;
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <span
                  aria-hidden="true"
                  className="size-4 shrink-0 rounded-full"
                  style={{ backgroundColor: m.color_index ? `var(--integrante-${m.color_index})` : 'var(--niebla)' }}
                />
                <div className="min-w-48 flex-1">
                  <p className="font-semibold">
                    {m.display_name}
                    {isMe && <span className="ms-2 font-normal text-niebla">{t('you')}</span>}
                  </p>
                  <p className="text-ayuda text-niebla">
                    {[tr(m.role as Role), m.user_id ? t('withAccount') : t('withoutAccount')].join(' · ')}
                  </p>
                  {pending && (
                    <p className="text-ayuda text-niebla">
                      {t('pendingInvite', { date: fmt.dateTime(new Date(pending.expires_at), { day: 'numeric', month: 'long' }) })}
                    </p>
                  )}
                </div>
                {isAdmin && !m.user_id && <InvitarDialog memberId={m.id} memberName={m.display_name} hasPending={Boolean(pending)} />}
              </li>
            );
          })}
        </ul>
      </section>

      {isAdmin && (
        <section aria-labelledby="agregar" className="mt-10">
          <h2 id="agregar" className="mb-4 text-titulo-3">
            {t('addMember')}
          </h2>
          <AgregarIntegrante />
        </section>
      )}
    </AppShell>
  );
}
