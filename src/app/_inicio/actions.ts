'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { startSession } from '@/lib/auth/server';
import { getPool } from '@/lib/db/pool';
import { allow } from '@/lib/share/ratelimit';

/**
 * Entrada directa, sin correo ni contraseña: crea una cuenta nueva y vacía (sin correo) y abre sesión.
 * Cada persona queda con su propio hogar; nadie ve datos de otros. Si pierde la sesión, puede volver
 * a entrar con un correo (sección "Ya tengo cuenta"), pero solo a cuentas que lo hayan registrado.
 */
export async function entrarDirecto() {
  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'desconocida';
  if (!allow(`directo:${ip}`, Number(process.env.DIRECT_IP_LIMIT ?? 30), 60 * 60_000)) redirect('/?error=limite');
  const { rows } = await getPool().query('insert into auth.users (email) values (null) returning id');
  await startSession({ id: rows[0].id as string, email: null });
  redirect('/crear-hogar');
}
