import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '@/lib/contrast';
import { allowedPairs, memberColors, palette } from '@/styles/tokens';

const css = readFileSync('src/app/globals.css', 'utf8');

const cssName: Record<string, string> = {
  cempasuchil: 'cempasuchil',
  jamaicaTexto: 'jamaica-texto',
  nopalTexto: 'nopal-texto',
};

describe('tokens de diseño', () => {
  it.each(Object.entries(palette))('la variable CSS de %s coincide con tokens.ts', (name, hex) => {
    const v = cssName[name] ?? name;
    expect(css).toMatch(new RegExp(`--${v}:\\s*${hex.toLowerCase()};`));
  });

  it.each(memberColors.map((m, i) => [i + 1, m] as const))(
    'integrante %i: CSS coincide con tokens.ts',
    (n, m) => {
      expect(css).toContain(`--integrante-${n}: ${m.marca.toLowerCase()};`);
      expect(css).toContain(`--integrante-${n}-relleno: ${m.relleno.toLowerCase()};`);
    },
  );

  it.each(allowedPairs.map(([fg, bg]) => [fg, bg] as const))(
    'el par %s sobre %s cumple AA (4.5:1)',
    (fg, bg) => {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(memberColors.map((m, i) => [i + 1, m.relleno] as const))(
    'integrante %i: texto blanco sobre el relleno cumple AA',
    (_n, relleno) => {
      expect(contrastRatio('#FFFFFF', relleno)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(memberColors.map((m, i) => [i + 1, m.marca] as const))(
    'integrante %i: la marca distingue contra papel al menos 3:1 (elemento gráfico)',
    (_n, marca) => {
      expect(contrastRatio(marca, palette.papel)).toBeGreaterThanOrEqual(3);
    },
  );

  it('el cempasúchil no se usa como texto sobre papel', () => {
    expect(contrastRatio(palette.cempasuchil, palette.papel)).toBeLessThan(4.5);
    expect(allowedPairs.some(([fg, bg]) => fg === palette.cempasuchil && bg !== palette.tinta)).toBe(false);
  });
});
