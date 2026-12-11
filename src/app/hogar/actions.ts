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

export type EditarState = { error?: string; saved?: boolean };

/** Cambia nombre y edad de un integrante (el administrador, o cada quien su propio registro). */
export async function editarIntegrante(memberId: string, _prev: EditarState, formData: FormData): Promise<EditarState> {
  const t = await getTranslations('household.errors');
  const name = String(formData.get('name') ?? '').trim();
  const ageRaw = String(formData.get('age') ?? '').trim();
  if (name.length < 1 || name.length > 60) return { error: t('memberName') };
  let birthYear: number | null = null;
  if (ageRaw !== '') {
    const age = Number(ageRaw);
    if (!Number.isInteger(age) || age < 0 || age > 17) return { error: t('age') };
    birthYear = new Date().getFullYear() - age;
  }
  const emailRaw = formData.get('email');
  const email = emailRaw === null ? undefined : String(emailRaw).trim();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: t('email') };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('household_members')
    .update({ display_name: name, birth_year: birthYear })
    .eq('id', memberId)
    .select('id');
  if (error || !data || data.length === 0) return { error: t('edit') };
  if (email !== undefined) {
    const { data: household } = await supabase.from('household_members').select('household_id').eq('id', memberId).maybeSingle();
    if (household) {
      if (email === '') {
        await supabase.from('member_contacts').delete().eq('member_id', memberId);
      } else {
        const { data: had } = await supabase.from('member_contacts').select('member_id').eq('member_id', memberId).maybeSingle();
        const { error: cErr } = had
          ? await supabase.from('member_contacts').update({ email }).eq('member_id', memberId)
          : await supabase.from('member_contacts').insert({ member_id: memberId, household_id: household.household_id, email });
        if (cErr) return { error: t('email') };
      }
    }
  }
  revalidatePath('/hogar');
  revalidatePath('/semana');
  return { saved: true };
}

/** Quita a un integrante sin cuenta o con ella. Sus eventos se quedan sin dueño. */
export async function quitarIntegrante(memberId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from('household_members').delete().eq('id', memberId);
  revalidatePath('/hogar');
  revalidatePath('/semana');
}
