import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'casa_sesion';
export const SESSION_DAYS = 30;

export type SessionPayload = { sub: string; email: string | null; exp: number };

const b64 = (s: string) => Buffer.from(s).toString('base64url');

function mac(data: string, secret: string) {
  return createHmac('sha256', secret).update(data).digest('base64url');
}

export function requireSecret(secret: string | undefined): string {
  if (!secret || secret.length < 32) {
    throw new Error('Falta SESSION_SECRET (mínimo 32 caracteres). Revisa .env.example.');
  }
  return secret;
}

/** Cookie firmada: `payload.firma`. Sin estado en el servidor; se invalida al vencer o al cerrar sesión. */
export function signSession(user: { id: string; email: string | null }, now = Date.now(), secretIn?: string): string {
  const secret = requireSecret(secretIn ?? process.env.SESSION_SECRET);
  const payload: SessionPayload = { sub: user.id, email: user.email, exp: Math.floor(now / 1000) + SESSION_DAYS * 86400 };
  const body = b64(JSON.stringify(payload));
  return `${body}.${mac(body, secret)}`;
}

export function verifySession(token: string | undefined | null, now = Date.now(), secretIn?: string): SessionPayload | null {
  if (!token) return null;
  const secret = requireSecret(secretIn ?? process.env.SESSION_SECRET);
  const [body, sig, extra] = token.split('.');
  if (!body || !sig || extra !== undefined) return null;
  const expected = Buffer.from(mac(body, secret));
  const given = Buffer.from(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (typeof p.sub !== 'string' || typeof p.exp !== 'number' || p.exp * 1000 <= now) return null;
    return p;
  } catch {
    return null;
  }
}

export function cookieOptions() {
  const secure = (process.env.NEXT_PUBLIC_APP_URL ?? '').startsWith('https://');
  return { httpOnly: true, sameSite: 'lax' as const, secure, path: '/', maxAge: SESSION_DAYS * 86400 };
}
