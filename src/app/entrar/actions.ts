'use server';

import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { env } from '@/lib/env';
import { safeNext } from '@/lib/safe-redirect';
import { createClient } from '@/lib/supabase/server';

export type EntrarState = { step: 'email' | 'code'; email: string; error?: string; siguiente: string };

const emailSchema = z.email();
const codeSchema = z.string().regex(/^\d{6}$/);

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
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ email: prev.email, token, type: 'email' });
    if (error) return { ...prev, siguiente, step: 'code', error: t('invalidCode') };
    redirect(siguiente);
  }

  const email = String(formData.get('email') ?? prev.email).trim().toLowerCase();
  if (!emailSchema.safeParse(email).success) {
    return { step: 'email', email, siguiente, error: t('invalidEmail') };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${env().NEXT_PUBLIC_APP_URL}/auth/confirm?siguiente=${encodeURIComponent(siguiente)}`,
    },
  });
  if (error) {
    const limited = error.status === 429 || error.code === 'over_email_send_rate_limit';
    return { step: 'email', email, siguiente, error: limited ? t('rateLimit') : t('invalidEmail') };
  }
  return { step: 'code', email, siguiente };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}
