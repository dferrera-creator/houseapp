'use server';

import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { createClient } from '@/lib/supabase/server';

export type CrearHogarState = {
  householdName: string;
  yourName: string;
  errors: { householdName?: string; yourName?: string; form?: string };
};

export async function crearHogar(_prev: CrearHogarState, formData: FormData): Promise<CrearHogarState> {
  const t = await getTranslations();
  const householdName = String(formData.get('householdName') ?? '').trim();
  const yourName = String(formData.get('yourName') ?? '').trim();
  const errors: CrearHogarState['errors'] = {};
  if (householdName.length < 1 || householdName.length > 80) errors.householdName = t('createHousehold.errors.householdName');
  if (yourName.length < 1 || yourName.length > 60) errors.yourName = t('createHousehold.errors.yourName');
  if (errors.householdName || errors.yourName) return { householdName, yourName, errors };

  const supabase = await createClient();
  const { error } = await supabase.rpc('create_household', { p_name: householdName, p_display_name: yourName });
  if (error) return { householdName, yourName, errors: { form: t('common.genericError') } };
  redirect('/bienvenida');
}
