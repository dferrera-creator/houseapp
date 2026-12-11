import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { signOut } from '@/app/entrar/actions';
import { Button } from '@/components/ui';

/** Marco de las pantallas: nombre de la app, navegación (con hogar) y salir. */
export async function AppShell({
  children,
  signedIn = false,
  current,
  role,
}: {
  children: React.ReactNode;
  signedIn?: boolean;
  current?: 'semana' | 'plan' | 'lista' | 'calendario' | 'despensa' | 'hogar' | 'finanzas' | 'tareas';
  /** El personal de apoyo no ve Finanzas. */
  role?: 'admin' | 'member' | 'staff';
}) {
  const t = await getTranslations('common');
  const tn = await getTranslations('nav');
  const links = [
    { id: 'plan' as const, href: '/plan', label: tn('plan') },
    { id: 'lista' as const, href: '/lista', label: tn('list') },
    { id: 'calendario' as const, href: '/calendario', label: tn('calendar') },
    { id: 'finanzas' as const, href: '/finanzas', label: tn('finance') },
    { id: 'tareas' as const, href: '/tareas', label: tn('chores') },
    { id: 'hogar' as const, href: '/hogar', label: tn('members') },
  ].filter((l) => !(l.id === 'finanzas' && role === 'staff'));
  return (
    <>
      <header className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 sm:px-6 lg:max-w-5xl lg:px-8">
        <span className="font-titulo text-destacado font-bold text-pino">{t('appName')}</span>
        {current && (
          <nav aria-label={tn('label')} className="order-last flex w-full flex-wrap gap-1 lg:order-none lg:w-auto">
            {links.map((l) => (
              <Link
                key={l.id}
                href={l.href}
                aria-current={current === l.id ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center rounded-base px-3 font-semibold text-pino ${
                  current === l.id ? 'bg-agua' : 'hover:bg-agua'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        )}
        {signedIn && (
          <form action={signOut}>
            <Button type="submit" variant="discreto">
              {t('signOut')}
            </Button>
          </form>
        )}
      </header>
      <main id="contenido" className="mx-auto w-full max-w-3xl px-4 pb-16 pt-4 sm:px-6 lg:max-w-5xl lg:px-8">
        {children}
      </main>
    </>
  );
}
