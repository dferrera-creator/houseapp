import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/safe-redirect';

describe('safeNext', () => {
  it.each(['/hogar', '/invitacion/abc123', '/hogar?x=1'])('acepta %s', (v) => {
    expect(safeNext(v)).toBe(v);
  });
  it.each(['https://malo.com', '//malo.com', '/\\malo.com', 'hogar', '', '/a\nb', undefined, null, 42])(
    'rechaza %s',
    (v) => {
      expect(safeNext(v)).toBe('/hogar');
    },
  );
  it('usa el valor de respaldo indicado', () => {
    expect(safeNext('//x', '/crear-hogar')).toBe('/crear-hogar');
  });
});
