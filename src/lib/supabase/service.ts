import { createClient } from '@supabase/supabase-js';
import { env } from '@/lib/env';

/**
 * Cliente con la llave de servicio: se salta RLS. Solo para tareas del servidor sin persona
 * (avisos programados); cada consulta debe filtrar por hogar de forma explícita.
 */
export function serviceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY. Revisa .env.example.');
  return createClient(env().NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
