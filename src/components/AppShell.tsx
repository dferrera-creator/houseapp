import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { signOut } from '@/app/entrar/actions';
import { AsistenteFlotante } from '@/components/asistente/AsistenteFlotante';
import { Button, Icon, type IconName } from '@/components/ui';
import { getSessionUser } from '@/lib/auth/server';
import { Notificaciones } from '@/components/Notificaciones';
import { createClient } from '@/lib/db/server';
import { Suspense } from 'react';

/** Marco de las pantallas: nombre de la app, navegación (con hogar) y salir. */
export async function AppShell({
  children,
  signedIn = false,
  current,
  role,
}: {
  children: React.ReactNode;
  signedIn?: boolean;
  current?: 'semana' | 'plan' | 'lista' | 'calendario' | 'despensa' | 'hogar' | 'finanzas' | 'tareas' | 'mascotas' | 'asistente';
  /** El personal de apoyo no ve Finanzas. */
  role?: 'admin' | 'member' | 'staff';
}) {
  const t = await getTranslations('common');
  const tn = await getTranslations('nav');
  // El asistente es para administración e integrantes; el personal de apoyo solo usa la lista.
  let showAssistant = false;
  if (signedIn && (await getSessionUser())) {
    const { data } = await (await createClient())
      .from('household_members')
      .select('role')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    showAssistant = Boolean(data) && data!.role !== 'staff';
  }
  type Id = 'plan' | 'lista' | 'calendario' | 'finanzas' | 'tareas' | 'mascotas' | 'hogar' | 'asistente';
  const all: { id: Id; href: string; label: string; icon: IconName }[] = [
    { id: 'plan', href: '/plan', label: tn('plan'), icon: 'home' },
    { id: 'lista', href: '/lista', label: tn('list'), icon: 'cart' },
    { id: 'calendario', href: '/calendario', label: tn('calendar'), icon: 'calendar' },
    { id: 'finanzas', href: '/finanzas', label: tn('finance'), icon: 'wallet' },
    { id: 'tareas', href: '/tareas', label: tn('chores'), icon: 'checkCircle' },
    { id: 'mascotas', href: '/mascotas', label: tn('pets'), icon: 'paw' },
    { id: 'hogar', href: '/hogar', label: tn('members'), icon: 'users' },
    ...(showAssistant ? [{ id: 'asistente' as const, href: '/asistente', label: tn('assistant'), icon: 'sparkles' as const }] : []),
  ];
  const links = all.filter((l) => !(l.id === 'finanzas' && role === 'staff') && !(l.id === 'plan' && role === 'staff'));
  // Móvil: cuatro pestañas y "Más". El personal de apoyo ve lo suyo primero.
  const primaryIds: Id[] = role === 'staff' ? ['lista', 'calendario', 'tareas', 'mascotas'] : ['plan', 'lista', 'calendario', 'finanzas'];
  const tabs = links.filter((l) => primaryIds.includes(l.id));
  const more = links.filter((l) => !primaryIds.includes(l.id));
  const moreActive = more.some((l) => l.id === current);
  const tint = 'text-pino';
  return (
    <>
      {current && (
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-[#e3e9e6] bg-white px-4 py-6 lg:flex">
          <span className="px-3 font-titulo text-destacado font-bold text-pino">{t('appName')}</span>
          <nav aria-label={tn('label')} className="mt-8 flex flex-1 flex-col gap-1">
            {links.map((l) => (
              <Link
                key={l.id}
                href={l.href}
                aria-current={current === l.id ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold ${
                  current === l.id ? 'bg-agua text-pino' : 'text-tinta hover:bg-papel'
                }`}
              >
                <Icon name={l.icon} size={22} className={current === l.id ? 'text-pino' : 'text-niebla'} />
                {l.label}
              </Link>
            ))}
          </nav>
          {signedIn && (
            <form action={signOut}>
              <Button type="submit" variant="discreto" className="w-full justify-start gap-3">
                {t('signOut')}
              </Button>
            </form>
          )}
        </aside>
      )}
      <div className={current ? 'lg:pl-60' : ''}>
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4 sm:px-6 lg:hidden">
          <span className="font-titulo text-destacado font-bold text-pino">{t('appName')}</span>
          {!current && signedIn && (
            <form action={signOut}>
              <Button type="submit" variant="discreto">
                {t('signOut')}
              </Button>
            </form>
          )}
        </header>
        <main id="contenido" className={`mx-auto w-full max-w-5xl px-4 pt-2 sm:px-6 lg:px-10 lg:pt-10 ${current ? 'pb-28 lg:pb-16' : 'pb-16'}`}>
          {children}
        </main>
      </div>
      {current && (
        <nav
          aria-label={tn('label')}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e3e9e6] bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        >
          <div className="mx-auto flex max-w-xl items-stretch justify-around px-1">
            {tabs.map((l) => (
              <Link
                key={l.id}
                href={l.href}
                aria-current={current === l.id ? 'page' : undefined}
                className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[0.72rem] font-semibold ${
                  current === l.id ? 'text-pino' : 'text-niebla'
                }`}
              >
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${current === l.id ? 'bg-agua' : ''}`}>
                  <Icon name={l.icon} size={22} />
                </span>
                <span className="max-w-full truncate">{l.label}</span>
              </Link>
            ))}
            <details className="group relative flex min-w-0 flex-1">
              <summary
                className={`flex min-h-14 w-full cursor-pointer list-none flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[0.72rem] font-semibold [&::-webkit-details-marker]:hidden ${
                  moreActive ? 'text-pino' : 'text-niebla'
                }`}
              >
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${moreActive ? 'bg-agua' : ''} group-open:bg-agua`}>
                  <Icon name="more" size={22} />
                </span>
                <span>{tn('more')}</span>
              </summary>
              <div className="absolute bottom-[calc(100%+0.5rem)] right-2 w-60 rounded-2xl bg-white p-2 shadow-[0_12px_40px_-8px_rgba(20,32,30,.35)]">
                {more.map((l) => (
                  <Link
                    key={l.id}
                    href={l.href}
                    aria-current={current === l.id ? 'page' : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold ${current === l.id ? 'bg-agua text-pino' : 'text-tinta hover:bg-papel'}`}
                  >
                    <Icon name={l.icon} size={22} className={tint} />
                    {l.label}
                  </Link>
                ))}
                {signedIn && (
                  <form action={signOut} className="border-t border-[#e3e9e6] pt-1">
                    <Button type="submit" variant="discreto" className="w-full justify-start">
                      {t('signOut')}
                    </Button>
                  </form>
                )}
              </div>
            </details>
          </div>
        </nav>
      )}
      {current && signedIn && (
        <Suspense fallback={null}>
          <Notificaciones />
        </Suspense>
      )}
      {showAssistant && <AsistenteFlotante />}
    </>
  );
}
