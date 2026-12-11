import { NextResponse, type NextRequest } from 'next/server';
import { demoEmail, demoEnabled, demoKeyOk } from '@/lib/auth/demo';
import { startSession } from '@/lib/auth/server';
import { getPool } from '@/lib/db/pool';
import { allow } from '@/lib/share/ratelimit';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };

/**
 * Entrada sin correo para pruebas: GET /api/demo?key=<DEMO_KEY>.
 * Apagada (404) mientras DEMO_KEY no esté definida con al menos 24 caracteres. Con la clave
 * correcta abre sesión como DEMO_EMAIL (o una cuenta de prueba) y lleva a /hogar.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.DEMO_KEY;
  if (!demoEnabled(secret)) return new NextResponse(null, { status: 404, headers: NO_STORE });

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'desconocida';
  if (!allow(`demo:${ip}`, 10, 15 * 60_000))
    return new NextResponse(null, { status: 429, headers: NO_STORE });

  if (!demoKeyOk(req.nextUrl.searchParams.get('key'), secret)) {
    return new NextResponse(null, { status: 404, headers: NO_STORE });
  }

  try {
    const email = demoEmail(process.env.DEMO_EMAIL);
    const { rows } = await getPool().query(
      `insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id`,
      [email],
    );
    await startSession({ id: rows[0].id as string, email });
    const base = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
    return NextResponse.redirect(new URL('/hogar', base), { status: 303, headers: NO_STORE });
  } catch (e) {
    console.error('demo:', e instanceof Error ? e.message : e);
    return new NextResponse(null, { status: 500, headers: NO_STORE });
  }
}
