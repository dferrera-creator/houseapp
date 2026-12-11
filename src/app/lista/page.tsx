import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { ListaSemana } from '@/components/ListaSemana';
import { getMyHousehold } from '@/lib/household';
import { currentList, itemsOf } from '@/lib/ritual/data';
import { createClient } from '@/lib/db/server';

export default async function ListaPage() {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');

  const t = await getTranslations('list');
  const fmt = await getFormatter();
  const canEdit = household.myRole !== 'staff';
  const supabase = await createClient();
  const list = household.onboarded === false ? null : await currentList(supabase, household.id, household.timezone, canEdit);

  return (
    <AppShell signedIn current="lista" role={household.myRole}>
      <h1 className="text-titulo-2">{t('title')}</h1>
      {!list ? (
        <p className="mt-4">{t('noAccess')}</p>
      ) : (
        <>
          <p className="mt-2 text-niebla">
            {t('weekOf', { date: fmt.dateTime(new Date(`${list.week_start}T12:00:00Z`), { day: 'numeric', month: 'long', timeZone: 'UTC' }) })}
          </p>
          <p className="mt-1 text-niebla">{canEdit ? t('lead') : t('readOnly')}</p>
          <ListaSemana listId={list.id} items={await itemsOf(supabase, list.id)} canEdit={canEdit} />
          <p className="mt-8">
            <Link href="/despensa" className="font-semibold text-pino underline">
              {t('toPantry')}
            </Link>
          </p>
        </>
      )}
    </AppShell>
  );
}
