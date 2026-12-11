'use server';

import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { getMyHousehold } from '@/lib/household';
import { buildOnboardingPayload, type Translate } from '@/lib/onboarding/payload';
import { createClient } from '@/lib/supabase/server';

export type BienvenidaState = { error?: string };

const schema = z
  .object({
    size: z.number().int().min(1).max(20),
    kids: z
      .array(z.object({ name: z.string().trim().min(1).max(60), age: z.number().int().min(0).max(17) }))
      .max(12),
    shop: z.enum(['tianguis', 'super', 'ambos']),
    planDay: z.number().int().min(0).max(6),
    elapsedMs: z.number().int().min(0).max(24 * 3600 * 1000).optional(),
    resumed: z.boolean().optional(),
  })
  .refine((a) => a.kids.length <= a.size - 1);

export async function completarOnboarding(_prev: BienvenidaState, formData: FormData): Promise<BienvenidaState> {
  const t = await getTranslations();
  let parsed;
  try {
    parsed = schema.safeParse(JSON.parse(String(formData.get('payload') ?? '')));
  } catch {
    return { error: t('onboarding.errors.invalid') };
  }
  if (!parsed.success) return { error: t('onboarding.errors.invalid') };

  const { household } = await getMyHousehold();
  if (!household) redirect('/crear-hogar');
  if (household.myRole !== 'admin') return { error: t('onboarding.errors.forbidden') };
  if (household.onboarded) redirect('/semana');

  const { elapsedMs, resumed, ...answers } = parsed.data;
  const payload = buildOnboardingPayload(answers, new Date(), household.timezone, t as unknown as Translate);

  const supabase = await createClient();
  const { error } = await supabase.rpc('save_onboarding', payload);
  if (error) {
    if (error.message.includes('already_onboarded')) redirect('/semana');
    if (error.message.includes('forbidden') || error.code === '42501') return { error: t('onboarding.errors.forbidden') };
    return { error: t('onboarding.errors.generic') };
  }

  // Medición de producto: tiempo desde que contestó la primera pregunta (mejor esfuerzo).
  await supabase.rpc('track_event', {
    p_name: 'onboarding_completed',
    p_props: { elapsed_ms: elapsedMs ?? null, resumed: resumed ?? false, size: answers.size, kids: answers.kids.length, shop: answers.shop },
  });
  redirect('/semana');
}
