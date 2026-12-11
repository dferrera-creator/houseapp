import { describe, expect, it } from 'vitest';
import { signSession, verifySession } from '@/lib/auth/session';

const SECRET = 'a'.repeat(40);
const user = { id: '00000000-0000-4000-8000-000000000001', email: 'a@example.com' };

describe('cookie de sesión firmada', () => {
  it('ida y vuelta', () => {
    const t = signSession(user, 1_000_000, SECRET);
    expect(verifySession(t, 1_000_000, SECRET)).toMatchObject({ sub: user.id, email: user.email });
  });
  it('vence a los 30 días', () => {
    const t = signSession(user, 0, SECRET);
    expect(verifySession(t, 29 * 86400_000, SECRET)).not.toBeNull();
    expect(verifySession(t, 31 * 86400_000, SECRET)).toBeNull();
  });
  it('rechaza contenido alterado, otra llave, formato roto y vacío', () => {
    const t = signSession(user, 0, SECRET);
    const [body, sig] = t.split('.');
    const forged = Buffer.from(JSON.stringify({ sub: 'otro', email: null, exp: 9_999_999_999 })).toString('base64url');
    expect(verifySession(`${forged}.${sig}`, 0, SECRET)).toBeNull();
    expect(verifySession(`${body}.${sig}x`, 0, SECRET)).toBeNull();
    expect(verifySession(t, 0, 'b'.repeat(40))).toBeNull();
    expect(verifySession('basura', 0, SECRET)).toBeNull();
    expect(verifySession(`${t}.extra`, 0, SECRET)).toBeNull();
    expect(verifySession(undefined, 0, SECRET)).toBeNull();
  });
  it('exige un secreto largo', () => {
    expect(() => signSession(user, 0, 'corto')).toThrow(/SESSION_SECRET/);
  });
});
