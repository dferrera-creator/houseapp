import { describe, expect, it } from 'vitest';
import { allow } from '@/lib/share/ratelimit';

describe('allow', () => {
  it('permite hasta el límite y luego niega; reinicia con la ventana', () => {
    const k = 'ip-1';
    for (let i = 0; i < 3; i++) expect(allow(k, 3, 1000, 0)).toBe(true);
    expect(allow(k, 3, 1000, 10)).toBe(false);
    expect(allow(k, 3, 1000, 1001)).toBe(true);
  });
  it('cuenta por separado cada clave', () => {
    expect(allow('a', 1, 1000, 0)).toBe(true);
    expect(allow('b', 1, 1000, 0)).toBe(true);
    expect(allow('a', 1, 1000, 1)).toBe(false);
  });
});
