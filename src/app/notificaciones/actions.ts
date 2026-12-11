'use server';

import { revalidatePath } from 'next/cache';
import { getSessionUser } from '@/lib/auth/server';
import { createClient } from '@/lib/db/server';

const KEY = /^[a-z]+:[A-Za-z0-9_.:-]{1,150}$/;

/** Marca avisos como leídos para quien tiene la sesión. Claves ya leídas o inválidas se ignoran. */
export async function marcarLeidas(keys: string[]) {
  if (!(await getSessionUser())) return;
  const valid = [...new Set(keys)].filter((k) => KEY.test(k)).slice(0, 50);
  if (valid.length === 0) return;
  const db = await createClient();
  const { data } = await db.from('notification_reads').select('key').in('key', valid);
  const have = new Set(((data ?? []) as { key: string }[]).map((r) => r.key));
  for (const key of valid) if (!have.has(key)) await db.from('notification_reads').insert({ key });
  revalidatePath('/', 'layout');
}
