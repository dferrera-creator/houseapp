'use server';

import { revalidatePath } from 'next/cache';
import { getMyHousehold } from '@/lib/household';
import { createLink } from '@/lib/share/link';
import { createClient } from '@/lib/supabase/server';

async function asAdmin() {
  const { household } = await getMyHousehold();
  if (!household || household.myRole !== 'admin') return null;
  return createClient();
}

/** Enlace nuevo: el anterior deja de funcionar. */
export async function regenerarEnlace() {
  const supabase = await asAdmin();
  if (!supabase) return;
  await createLink(supabase);
  revalidatePath('/plan');
}

export async function desactivarEnlace() {
  const supabase = await asAdmin();
  if (!supabase) return;
  await supabase.rpc('revoke_share_link');
  revalidatePath('/plan');
}

export async function cambiarNombresMenores(formData: FormData) {
  const supabase = await asAdmin();
  if (!supabase) return;
  await supabase.rpc('set_share_link_kids', { p_show: formData.get('show') === 'on' });
  revalidatePath('/plan');
}

export type AvisosState = { saved?: boolean; error?: string };

export async function guardarAvisos(_prev: AvisosState, formData: FormData): Promise<AvisosState> {
  const supabase = await asAdmin();
  if (!supabase) return { error: 'forbidden' };
  const { error } = await supabase.rpc('set_notification_settings', {
    p_auto_send: formData.get('auto') === 'on',
    p_monday_summary: formData.get('monday') === 'on',
  });
  if (error) return { error: 'generic' };
  revalidatePath('/plan');
  return { saved: true };
}
