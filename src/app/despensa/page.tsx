import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AppShell } from '@/components/AppShell';
import { getMyHousehold } from '@/lib/household';
import { createClient } from '@/lib/db/server';
import { AgregarBasicos, AgregarProducto, ProductoFila } from './Controles';

export default async function DespensaPage() {
  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole === 'admin' && household.onboarded === false) redirect('/bienvenida');

  const t = await getTranslations('pantry');
  const tcat = await getTranslations('categories');
  const canEdit = household.myRole !== 'staff';
  const supabase = await createClient();
  const { data } = await supabase
    .from('pantry_items')
    .select('id, name, category, status')
    .eq('household_id', household.id)
    .order('category', { ascending: true })
    .order('name', { ascending: true });
  const items = data ?? [];
  const cats = [...new Set(items.map((i) => i.category))];

  return (
    <AppShell signedIn current="lista" role={household.myRole}>
      <h1 className="text-titulo-2">{t('title')}</h1>
      <p className="mt-2 text-niebla">{canEdit ? t('lead') : t('readOnly')}</p>

      {items.length === 0 ? (
        <>
          <p className="mt-6 rounded-base bg-agua px-4 py-3">{t('empty')}</p>
          {canEdit && <AgregarBasicos />}
        </>
      ) : (
        cats.map((c) => (
          <section key={c} aria-label={tcat.has(c) ? tcat(c) : c} className="mt-6">
            <h2 className="text-ayuda font-semibold text-niebla">{tcat.has(c) ? tcat(c) : c}</h2>
            <ul className="divide-y divide-niebla/30">
              {items
                .filter((i) => i.category === c)
                .map((i) => (
                  <ProductoFila key={i.id} id={i.id} name={i.name} missing={i.status === 'falta'} canEdit={canEdit} />
                ))}
            </ul>
          </section>
        ))
      )}
      {canEdit && <AgregarProducto />}
      <p className="mt-8">
        <Link href="/lista" className="font-semibold text-pino underline">
          {t('toList')}
        </Link>
      </p>
    </AppShell>
  );
}
