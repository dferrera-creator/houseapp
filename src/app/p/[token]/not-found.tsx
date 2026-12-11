import { getTranslations } from 'next-intl/server';

export default async function EnlaceInactivo() {
  const t = await getTranslations('share');
  return (
    <main id="contenido" className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-titulo-2">{t('inactiveTitle')}</h1>
      <p className="mt-3 text-niebla">{t('inactiveBody')}</p>
    </main>
  );
}
