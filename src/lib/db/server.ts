import { getSessionUser } from '@/lib/auth/server';
import { createDbClient, type DbClient } from './client';
import { getPool } from './pool';

/** Cliente de la persona con sesión (rol authenticated) o anónimo si no hay sesión. */
export async function createClient(): Promise<DbClient> {
  const user = await getSessionUser();
  return createDbClient(getPool(), user ? { role: 'authenticated', user } : { role: 'anon' });
}

/** Sin sesión: solo ve lo que el rol anon puede ejecutar (p. ej. get_shared_plan). */
export function anonClient(): DbClient {
  return createDbClient(getPool(), { role: 'anon' });
}

/**
 * Rol de servicio: se salta RLS. Solo para tareas del servidor sin persona (avisos programados);
 * cada consulta debe filtrar por hogar de forma explícita.
 */
export function serviceClient(): DbClient {
  return createDbClient(getPool(), { role: 'service_role' });
}
