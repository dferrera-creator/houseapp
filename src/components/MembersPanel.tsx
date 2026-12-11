import { getFormatter, getTranslations } from 'next-intl/server';
import { AgregarIntegrante } from '@/app/hogar/AgregarIntegrante';
import { EditarDialog } from '@/app/hogar/EditarDialog';
import { InvitarDialog } from '@/app/hogar/InvitarDialog';
import { QuitarDialog } from '@/app/hogar/QuitarDialog';
import type { getMyHousehold, Role } from '@/lib/household';
import { createClient } from '@/lib/supabase/server';

type Household = NonNullable<Awaited<ReturnType<typeof getMyHousehold>>['household']>;

/** Integrantes del hogar con sus acciones: se usa en /hogar y dentro de "Tu primera semana". */
export async function MembersPanel({ household, lead }: { household: Household; lead: string }) {
  const t = await getTranslations('household');
  const tr = await getTranslations('roles');
  const fmt = await getFormatter();
  const isAdmin = household.myRole === 'admin';
  const onlyMe = household.members.length === 1;
  const year = new Date().getFullYear();
  const contacts = new Map<string, string>();
  if (isAdmin) {
    const supabase = await createClient();
    const { data } = await supabase.from('member_contacts').select('member_id, email');
    for (const c of data ?? []) contacts.set(c.member_id as string, c.email as string);
  }

  return (
    <div>
      <p className="text-niebla">{lead}</p>
      {onlyMe && isAdmin && <p className="mt-4 rounded-base bg-agua px-4 py-3">{t('empty')}</p>}

      <ul className="mt-5 flex flex-col divide-y divide-niebla/30">
        {household.members.map((m) => {
          const pending = household.pending.find((p) => p.member_id === m.id);
          const isMe = m.id === household.myMemberId;
          const meta = [
            tr(m.role as Role),
            m.user_id ? t('withAccount') : t('withoutAccount'),
            ...(m.birth_year !== null ? [t('ageYears', { n: Math.max(0, year - m.birth_year) })] : []),
          ].join(' · ');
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
                <p className="text-ayuda text-niebla">{meta}</p>
                {pending && (
                  <p className="text-ayuda text-niebla">
                    {t('pendingInvite', { date: fmt.dateTime(new Date(pending.expires_at), { day: 'numeric', month: 'long' }) })}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {(isAdmin || isMe) && <EditarDialog memberId={m.id} name={m.display_name} age={m.birth_year === null ? null : Math.max(0, year - m.birth_year)} email={isAdmin && !m.user_id ? (contacts.get(m.id) ?? '') : undefined} />}
                {isAdmin && m.role !== 'admin' && <QuitarDialog memberId={m.id} name={m.display_name} />}
                {isAdmin && !m.user_id && <InvitarDialog memberId={m.id} memberName={m.display_name} hasPending={Boolean(pending)} />}
              </div>
            </li>
          );
        })}
      </ul>

      {isAdmin && (
        <div className="mt-8">
          <h3 className="mb-4 text-destacado font-bold">{t('addMember')}</h3>
          <AgregarIntegrante />
        </div>
      )}
    </div>
  );
}
