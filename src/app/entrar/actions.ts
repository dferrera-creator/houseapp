'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { buildLoginMail } from '@/lib/auth/mail';
import { CODE_TTL_MINUTES, issueCode, verifyCode } from '@/lib/auth/codes';
import { endSession, startSession } from '@/lib/auth/server';
import { sendMails } from '@/lib/mail';
import { safeNext } from '@/lib/safe-redirect';
import { allow } from '@/lib/share/ratelimit';

export type EntrarState = { step: 'email' | 'code'; email: string; error?: string; siguiente: string };

const emailSchema = z.email();
const codeSchema = z.string().regex(/^\d{6}$/);

// Tope por dirección y 15 minutos. Se puede subir (AUTH_IP_LIMIT) para las pruebas de punta a punta.
const ipLimit = () => Number(process.env.AUTH_IP_LIMIT ?? 20);

async function clientIp() {
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'desconocida';
}

/** Una sola acción para el flujo de entrada: pedir código, confirmarlo o cambiar de correo. */
export async function entrar(prev: EntrarState, formData: FormData): Promise<EntrarState> {
  const intent = String(formData.get('intent') ?? 'request');
  const t = await getTranslations('auth.errors');
  const siguiente = safeNext(formData.get('siguiente') ?? prev.siguiente);

  if (intent === 'change') return { step: 'email', email: '', siguiente };

  if (intent === 'verify') {
    const token = String(formData.get('code') ?? '').replace(/\s/g, '');
    if (!codeSchema.safeParse(token).success) {
      return { ...prev, siguiente, step: 'code', error: t('codeFormat') };
    }
    // Frena a quien prueba códigos al azar desde una misma dirección.
    if (!allow(`verify:${await clientIp()}`, ipLimit() + 10, 15 * 60_000)) {
      return { ...prev, siguiente, step: 'code', error: t('rateLimit') };
    }
    const result = await verifyCode(prev.email, token);
    if (!result.ok) return { ...prev, siguiente, step: 'code', error: t('invalidCode') };
    await startSession({ id: result.user.id, email: result.user.email });
    redirect(siguiente);
  }

  const email = String(formData.get('email') ?? prev.email).trim().toLowerCase();
  if (!emailSchema.safeParse(email).success) {
    return { step: 'email', email, siguiente, error: t('invalidEmail') };
  }
  if (!allow(`request:${await clientIp()}`, ipLimit(), 15 * 60_000)) {
    return { step: 'email', email, siguiente, error: t('rateLimit') };
  }
  const issued = await issueCode(email);
  if (!issued.ok) return { step: 'email', email, siguiente, error: t('rateLimit') };

  const all = await getTranslations();
  const mail = buildLoginMail(issued.code, CODE_TTL_MINUTES, (k, v) => all(k as never, v as never));
  const sent = await sendMails([{ to: email, ...mail }]);
  if (sent.failed.length > 0) return { step: 'email', email, siguiente, error: t('mailFailed') };
  return { step: 'code', email, siguiente };
}

export async function signOut() {
  await endSession();
  redirect('/');
}
