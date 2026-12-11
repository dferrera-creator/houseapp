import { timingSafeEqual } from 'node:crypto';

export const DEMO_KEY_MIN_LENGTH = 24;
export const DEMO_EMAIL_DEFAULT = 'demo@casaenorden.test';

/** La entrada de demostración solo existe si DEMO_KEY está definida y es larga; sin ella queda apagada. */
export function demoEnabled(secret: string | undefined): secret is string {
  return typeof secret === 'string' && secret.length >= DEMO_KEY_MIN_LENGTH;
}

/** Compara la clave recibida con DEMO_KEY en tiempo constante. */
export function demoKeyOk(given: string | null | undefined, secret: string | undefined): boolean {
  if (!demoEnabled(secret) || typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Correo de la cuenta de demostración: DEMO_EMAIL si es válido; si no, uno de prueba. */
export function demoEmail(raw: string | undefined): string {
  const e = (raw ?? '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : DEMO_EMAIL_DEFAULT;
}
