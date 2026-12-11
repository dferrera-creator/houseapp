import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { runAvisos } from '@/lib/avisos/run';

export const dynamic = 'force-dynamic';

function authorized(req: NextRequest, secret: string) {
  const given = Buffer.from(req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '');
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Lo llama una tarea programada cada ~15 minutos con `Authorization: Bearer $CRON_SECRET`.
 * `?now=` (ISO) permite simular la hora solo si CRON_ALLOW_NOW=true (pruebas).
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return NextResponse.json({ error: 'cron_disabled' }, { status: 503 });
  if (!authorized(req, secret)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  let now = new Date();
  const override = req.nextUrl.searchParams.get('now');
  if (override && process.env.CRON_ALLOW_NOW === 'true') {
    const d = new Date(override);
    if (Number.isNaN(d.getTime())) return NextResponse.json({ error: 'bad_now' }, { status: 400 });
    now = d;
  }
  try {
    return NextResponse.json({ ok: true, now: now.toISOString(), ...(await runAvisos(now)) });
  } catch (e) {
    console.error('avisos:', e instanceof Error ? e.message : e);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
