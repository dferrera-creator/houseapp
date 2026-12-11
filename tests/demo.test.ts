import { describe, expect, it } from 'vitest';
import { DEMO_EMAIL_DEFAULT, demoEmail, demoEnabled, demoKeyOk } from '@/lib/auth/demo';

const KEY = 'k'.repeat(24);

describe('entrada de demostración', () => {
  it('está apagada sin clave o con una clave corta', () => {
    expect(demoEnabled(undefined)).toBe(false);
    expect(demoEnabled('')).toBe(false);
    expect(demoEnabled('corta')).toBe(false);
    expect(demoEnabled(KEY)).toBe(true);
  });

  it('solo acepta la clave exacta', () => {
    expect(demoKeyOk(KEY, KEY)).toBe(true);
    expect(demoKeyOk(`${KEY}x`, KEY)).toBe(false);
    expect(demoKeyOk(KEY.slice(1), KEY)).toBe(false);
    expect(demoKeyOk('', KEY)).toBe(false);
    expect(demoKeyOk(null, KEY)).toBe(false);
    expect(demoKeyOk(undefined, KEY)).toBe(false);
  });

  it('nunca acepta nada si la clave del servidor falta o es corta', () => {
    expect(demoKeyOk('', undefined)).toBe(false);
    expect(demoKeyOk('corta', 'corta')).toBe(false);
  });

  it('usa DEMO_EMAIL si es válido y uno de prueba si no', () => {
    expect(demoEmail('  Ana@Correo.com ')).toBe('ana@correo.com');
    expect(demoEmail('no-es-correo')).toBe(DEMO_EMAIL_DEFAULT);
    expect(demoEmail(undefined)).toBe(DEMO_EMAIL_DEFAULT);
  });
});
