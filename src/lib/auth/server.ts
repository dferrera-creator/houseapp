import { cookies } from 'next/headers';
import { cookieOptions, SESSION_COOKIE, signSession, verifySession } from './session';

/** Persona con sesión (o null), según la cookie firmada. */
export async function getSessionUser(): Promise<{ id: string; email: string | null } | null> {
  const store = await cookies();
  const p = verifySession(store.get(SESSION_COOKIE)?.value);
  return p ? { id: p.sub, email: p.email } : null;
}

export async function startSession(user: { id: string; email: string | null }) {
  (await cookies()).set(SESSION_COOKIE, signSession(user), cookieOptions());
}

export async function endSession() {
  (await cookies()).set(SESSION_COOKIE, '', { ...cookieOptions(), maxAge: 0 });
}
