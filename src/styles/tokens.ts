/**
 * Fuente única de los tokens de color. `globals.css` repite estos valores como
 * variables CSS; la prueba tests/design-tokens.test.ts verifica que coincidan
 * y que cada par permitido cumpla contraste AA (4.5:1).
 */
export const palette = {
  pino: '#0F4C45',
  cempasuchil: '#F5A524',
  papel: '#F7F9F7',
  agua: '#DDEFEA',
  tinta: '#14201E',
  niebla: '#5A6B68',
  jamaica: '#C8394A',
  nopal: '#1F7A52',
  // Variantes oscuras para texto sobre agua (jamaica y nopal base no llegan a 4.5:1 ahí).
  jamaicaTexto: '#A82E3E',
  nopalTexto: '#1A6B47',
} as const;

/** Colores de integrantes: `marca` para puntos y bordes; `relleno` para bloques con texto blanco. */
export const memberColors = [
  { marca: '#3E7CB1', relleno: '#356A97' },
  { marca: '#8A5FBF', relleno: '#7B4FB0' },
  { marca: '#D9663B', relleno: '#B4512C' },
  { marca: '#2A9D8F', relleno: '#1F7F73' },
  { marca: '#B5578C', relleno: '#A14A7C' },
  { marca: '#6B7F3A', relleno: '#5C6E32' },
] as const;

/** Pares texto/fondo permitidos. Cualquier par nuevo debe agregarse aquí y pasar AA. */
export const allowedPairs: ReadonlyArray<readonly [fg: string, bg: string]> = [
  [palette.tinta, palette.papel],
  [palette.tinta, palette.agua],
  [palette.tinta, palette.cempasuchil],
  [palette.niebla, palette.papel],
  [palette.niebla, palette.agua],
  [palette.pino, palette.papel],
  [palette.pino, palette.agua],
  [palette.papel, palette.pino],
  [palette.jamaica, palette.papel],
  [palette.jamaicaTexto, palette.agua],
  [palette.nopal, palette.papel],
  [palette.nopalTexto, palette.agua],
  ['#FFFFFF', palette.jamaica],
  ['#FFFFFF', palette.nopal],
];
