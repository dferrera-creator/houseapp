import { getTranslations } from 'next-intl/server';
import { AgregarArticulo } from '@/app/lista/AgregarArticulo';
import { ArticuloFila } from '@/app/lista/ArticuloFila';
import type { Item } from '@/lib/ritual/data';

const STORES = ['tianguis', 'super'] as const;

/** Lista agrupada por tienda y categoría. La usan /lista y el paso 1 del plan del domingo. */
export async function ListaSemana({
  listId,
  items,
  canEdit,
}: {
  listId: string;
  items: Item[];
  canEdit: boolean;
}) {
  const t = await getTranslations('list');
  const ts = await getTranslations('stores');
  const tcat = await getTranslations('categories');
  const done = items.filter((i) => i.checked).length;

  return (
    <div>
      {items.length === 0 ? (
        <p className="text-niebla mt-3">{t('empty')}</p>
      ) : (
        <p className="text-niebla mt-3" aria-live="polite">
          {t('bought', { done, total: items.length })}
        </p>
      )}
      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-8">
        {STORES.map((store) => {
          const inStore = items.filter((i) => i.store === store);
          if (inStore.length === 0) return null;
          const cats = [...new Set(inStore.map((i) => i.category))];
          return (
            <section key={store} aria-label={ts(store)} className="mt-6">
              <h3 className="rounded-base bg-agua text-pino px-3 py-2 font-bold">{ts(store)}</h3>
              {cats.map((c) => (
                <div key={c} className="mt-3">
                  <h4 className="text-ayuda text-niebla font-semibold">
                    {tcat.has(c) ? tcat(c) : c}
                  </h4>
                  <ul className="divide-niebla/30 divide-y">
                    {inStore
                      .filter((i) => i.category === c)
                      .map((i) => (
                        <ArticuloFila key={i.id} item={i} canEdit={canEdit} />
                      ))}
                  </ul>
                </div>
              ))}
            </section>
          );
        })}
      </div>
      {canEdit && <AgregarArticulo listId={listId} />}
    </div>
  );
}
