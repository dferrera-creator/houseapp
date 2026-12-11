import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Icon, IconBadge, Pill, type IconName, type Tint } from '@/components/ui';
import { getSessionUser } from '@/lib/auth/server';
import { entrarDirecto } from './_inicio/actions';
import { Tour } from './_inicio/Tour';
import { Video } from './_inicio/Video';

const cta = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cempasuchil px-6 py-2 text-destacado font-bold text-tinta shadow-[0_8px_20px_-8px_rgba(245,165,36,.8)] hover:brightness-95';

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const t = await getTranslations('home');
  const tc = await getTranslations('common');
  const user = await getSessionUser();
  const sp = await searchParams;
  const steps: { id: 'one' | 'two' | 'three'; icon: IconName; tint: Tint }[] = [
    { id: 'one', icon: 'cart', tint: 'verde' },
    { id: 'two', icon: 'calendar', tint: 'azul' },
    { id: 'three', icon: 'users', tint: 'naranja' },
  ];

  return (
    <>
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <span className="flex items-center gap-2 font-titulo text-destacado font-bold text-pino">
          <IconBadge name="home" tint="pino" size={36} />
          {tc('appName')}
        </span>
        <Link href={user ? '/plan' : '/entrar'} className="inline-flex min-h-11 items-center rounded-xl px-3 font-semibold text-pino hover:bg-agua">
          {user ? t('goToHousehold') : t('haveAccount')}
        </Link>
      </header>

      <main id="contenido">
        <section className="relative overflow-hidden bg-[radial-gradient(120%_90%_at_85%_0%,#dbf0ea_0%,#f7f9f7_60%)]">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pb-24 lg:pt-12">
            <div>
              <Pill tone="info">{t('badge')}</Pill>
              <h1 className="mt-4 text-titulo-1">{t('title')}</h1>
              <p className="mt-4 max-w-xl text-destacado text-niebla">{t('lead')}</p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                {user ? (
                  <Link href="/plan" className={cta}>{t('goToHousehold')}</Link>
                ) : (
                  <form action={entrarDirecto}>
                    <button type="submit" className={cta}>
                      {t('cta')}
                      <Icon name="chevronRight" size={20} />
                    </button>
                  </form>
                )}
                <a href="#video" className="inline-flex min-h-12 items-center gap-2 rounded-xl px-3 font-semibold text-pino hover:bg-agua">
                  <Icon name="play" size={18} />
                  {t('watch')}
                </a>
              </div>
              {sp.error === 'limite' && <p role="alert" className="mt-4 font-semibold text-jamaica-texto">{t('limit')}</p>}
              <p className="mt-4 text-ayuda text-niebla">{t('noSignup')}</p>
            </div>

            <div aria-hidden="true" className="relative mx-auto w-full max-w-sm">
              <div className="rounded-[2rem] bg-white p-4 shadow-[0_30px_60px_-30px_rgba(15,76,69,.55)]">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-titulo font-bold text-pino">{t('hero.week')}</span>
                  <Pill tone="ok">{t('hero.ready')}</Pill>
                </div>
                {(['one', 'two', 'three'] as const).map((k, i) => (
                  <div key={k} className="mb-2 flex items-center gap-3 rounded-2xl bg-papel px-3 py-3">
                    <IconBadge name={(['cart', 'calendar', 'wallet'] as const)[i]!} tint={(['verde', 'azul', 'ambar'] as const)[i]!} size={36} />
                    <span className="font-semibold">{t(`hero.${k}`)}</span>
                  </div>
                ))}
                <div className="mt-3 rounded-2xl bg-pino px-4 py-3 text-white">
                  <p className="text-ayuda text-white/80">{t('hero.sent')}</p>
                  <p className="font-bold">{t('hero.family')}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="como">
          <h2 id="como" className="text-titulo-2">{t('how.title')}</h2>
          <p className="mt-2 max-w-2xl text-niebla">{t('how.lead')}</p>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {steps.map((s, n) => (
              <li key={s.id} className="rounded-3xl bg-white p-6 shadow-[0_1px_2px_rgba(20,32,30,.05),0_10px_28px_-14px_rgba(20,32,30,.18)]">
                <div className="flex items-center gap-3">
                  <IconBadge name={s.icon} tint={s.tint} size={48} />
                  <span className="font-titulo text-titulo-3 text-niebla">{n + 1}</span>
                </div>
                <h3 className="mt-4 text-destacado font-bold">{t(`how.${s.id}.title`)}</h3>
                <p className="mt-1 text-niebla">{t(`how.${s.id}.body`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-[#eef6f3] py-16" aria-labelledby="tour">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 id="tour" className="text-titulo-2">{t('tour.title')}</h2>
            <p className="mb-8 mt-2 max-w-2xl text-niebla">{t('tour.lead')}</p>
            <Tour />
          </div>
        </section>

        <section id="video" className="mx-auto max-w-4xl scroll-mt-4 px-4 py-16 sm:px-6" aria-labelledby="tutorial">
          <h2 id="tutorial" className="text-titulo-2">{t('video.heading')}</h2>
          <p className="mb-6 mt-2 text-niebla">{t('video.lead')}</p>
          <Video />
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="flex flex-col items-center gap-5 rounded-[2rem] bg-pino px-6 py-12 text-center text-white">
            <h2 className="text-titulo-2">{t('final.title')}</h2>
            <p className="max-w-xl text-white/85">{t('final.lead')}</p>
            {user ? (
              <Link href="/plan" className={cta}>{t('goToHousehold')}</Link>
            ) : (
              <form action={entrarDirecto}>
                <button type="submit" className={cta}>{t('cta')}</button>
              </form>
            )}
          </div>
        </section>
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-10 text-ayuda text-niebla sm:px-6">{t('footer')}</footer>
    </>
  );
}
