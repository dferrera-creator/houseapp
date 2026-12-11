import type { DbClient as SupabaseClient } from '@/lib/db/client';
import { env } from '@/lib/env';
import { decryptToken, encryptToken, generateToken, hashToken } from './token';

export type ActiveLink = { url: string; showKids: boolean };

export const linkUrl = (token: string) => `${env().NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/p/${token}`;

/** Enlace activo del hogar (solo lo puede leer el administrador). */
export async function activeLink(supabase: SupabaseClient): Promise<ActiveLink | null> {
  const { data } = await supabase
    .from('share_links')
    .select('token_enc, show_kids')
    .is('revoked_at', null)
    .maybeSingle();
  if (!data) return null;
  const token = decryptToken(data.token_enc as string);
  return token ? { url: linkUrl(token), showKids: data.show_kids as boolean } : null;
}

/** Crea un enlace nuevo (el anterior deja de funcionar). */
export async function createLink(supabase: SupabaseClient): Promise<ActiveLink | null> {
  const token = generateToken();
  const { error } = await supabase.rpc('create_share_link', {
    p_token_hash: hashToken(token),
    p_token_enc: encryptToken(token),
  });
  if (error) return null;
  return activeLink(supabase);
}

/** El enlace vigente o, si no hay, uno nuevo. */
export async function ensureLink(supabase: SupabaseClient): Promise<ActiveLink | null> {
  return (await activeLink(supabase)) ?? (await createLink(supabase));
}
