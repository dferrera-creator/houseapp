import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/** Token del enlace de solo lectura: 192 bits al azar, en base64url (32 caracteres). */
export function generateToken(): string {
  return randomBytes(24).toString('base64url');
}

/** En la base solo se guarda el hash; el token nunca viaja ni se guarda en claro. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export const TOKEN_FORMAT = /^[A-Za-z0-9_-]{32}$/;

function key(secret: string | undefined): Buffer {
  if (!secret || secret.length < 16) {
    throw new Error('Falta APP_SECRET (mínimo 16 caracteres). Revisa .env.example.');
  }
  return createHash('sha256').update(`casa-en-orden:share:${secret}`).digest();
}

/** Copia cifrada (AES-256-GCM) para que el administrador pueda volver a ver el enlace. */
export function encryptToken(token: string, secret = process.env.APP_SECRET): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(secret), iv);
  const body = Buffer.concat([c.update(token, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}

export function decryptToken(enc: string, secret = process.env.APP_SECRET): string | null {
  try {
    const raw = Buffer.from(enc, 'base64url');
    const d = createDecipheriv('aes-256-gcm', key(secret), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}
