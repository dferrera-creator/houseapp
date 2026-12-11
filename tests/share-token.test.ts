import { describe, expect, it } from 'vitest';
import { decryptToken, encryptToken, generateToken, hashToken, TOKEN_FORMAT } from '@/lib/share/token';

const SECRET = 'un-secreto-de-prueba-largo';

describe('token del enlace', () => {
  it('es largo, con formato fijo y distinto cada vez', () => {
    const a = generateToken();
    expect(a).toMatch(TOKEN_FORMAT);
    expect(generateToken()).not.toBe(a);
  });
  it('el hash es sha256 hexadecimal y estable', () => {
    expect(hashToken('x')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken('x')).toBe(hashToken('x'));
    expect(hashToken('x')).not.toBe(hashToken('y'));
  });
  it('cifra y descifra con el mismo secreto', () => {
    const t = generateToken();
    const enc = encryptToken(t, SECRET);
    expect(enc).not.toContain(t);
    expect(decryptToken(enc, SECRET)).toBe(t);
  });
  it('con otro secreto o texto alterado no descifra', () => {
    const enc = encryptToken('abc', SECRET);
    expect(decryptToken(enc, 'otro-secreto-distinto-1')).toBeNull();
    expect(decryptToken(enc.slice(0, -2) + 'AA', SECRET)).toBeNull();
    expect(decryptToken('basura', SECRET)).toBeNull();
  });
  it('sin APP_SECRET falla con un mensaje claro', () => {
    expect(() => encryptToken('abc', '')).toThrow(/APP_SECRET/);
  });
});
