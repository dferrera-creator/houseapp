'use server';

import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { env } from '@/lib/env';
import { getMyHousehold, nextFreeColor } from '@/lib/household';
import { createClient } from '@/lib/supabase/server';

export type AgregarState = { name: string; role: string; error?: string; added?: string };

export async function agregarIntegrante(_prev: AgregarState, formData: FormData): Promise<AgregarState> {
  const t = await getTranslations('household');
  const name = String(formData.get('name') ?? '').trim();
  const role = String(formData.get('role') ?? 'member');
  if (name.length < 1 || name.length > 60) return { name, role, error: t('errors.memberName') };
  if (role !== 'member' && role !== 'staff') return { name, role: 'member', error: t('errors.forbidden') };

  const { household } = await getMyHousehold();
  if (!household || household.myRole !== 'admin') return { name, role, error: t('errors.forbidden') };
  const color = nextFreeColor(household.members);
  if (color === null) return { name, role, error: t('errors.full') };

  const supabase = await createClient();
  const { error } = await supabase
    .from('household_members')
    .insert({ household_id: household.id, display_name: name, role, color_index: color });
  if (error) return { name, role, error: error.code === '42501' ? t('errors.forbidden') : (await getTranslations('common'))('genericError') };
  revalidatePath('/hogar');
  return { name: '', role: 'member', added: t('memberAdded', { name }) };
}

export type InvitarState = { link?: string; error?: string };

const emailSchema = z.email();

export async function crearInvitacion(memberId: string, memberName: string, _prev: InvitarState, formData: FormData): Promise<InvitarState> {
  const t = await getTranslations('invite.errors');
  const email = String(formData.get('email') ?? '').trim();
  if (email && !emailSchema.safeParse(email).success) return { error: t('invalidEmail') };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_invitation', { p_member_id: memberId, p_email: email || null });
  if (error) {
    if (error.message.includes('member_already_has_account')) return { error: t('alreadyHasAccount', { name: memberName }) };
    if (error.message.includes('forbidden') || error.code === '42501') return { error: t('forbidden') };
    return { error: (await getTranslations('common'))('genericError') };
  }
  revalidatePath('/hogar');
  return { link: `${env().NEXT_PUBLIC_APP_URL}/invitacion/${data as string}` };
}
