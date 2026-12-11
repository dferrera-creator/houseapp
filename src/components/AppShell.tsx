import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui';
import { signOut } from '@/app/entrar/actions';

/** Marco de las pantallas con sesión: nombre de la app, salir y el contenido. */
export async function AppShell({ children, signedIn = false }: { children: React.ReactNode; signedIn?: boolean }) {
  const t = await getTranslations('common');
  return (
    <>
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-4">
        <span className="font-titulo text-destacado font-bold text-pino">{t('appName')}</span>
        {signedIn && (
          <form action={signOut}>
            <Button type="submit" variant="discreto">
              {t('signOut')}
            </Button>
          </form>
        )}
      </header>
      <main id="contenido" className="mx-auto w-full max-w-3xl px-4 pb-16 pt-4">
        {children}
      </main>
    </>
  );
}
