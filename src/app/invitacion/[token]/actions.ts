'use server';

import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';

export type AceptarState = { error?: string };

export async function aceptarInvitacion(token: string, _prev: AceptarState): Promise<AceptarState> {
  const t = await getTranslations('invitation.errors');
  const supabase = await createClient();
  const { error } = await supabase.rpc('accept_invitation', { p_token: token });
  if (error) {
    if (error.message.includes('invitation_email_mismatch')) return { error: t('emailMismatch') };
    if (error.message.includes('already_member')) return { error: t('alreadyMember') };
    return { error: t('generic') };
  }
  redirect('/semana');
}
