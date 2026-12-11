import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { buildPlanEmail, type PlanSnapshot } from '@/lib/ritual/plan-email';
import es from '../messages/es-MX.json';

const tr = createTranslator({ locale: 'es-MX', messages: es }) as unknown as (k: string, v?: Record<string, string | number>) => string;
const snap: PlanSnapshot = {
  household: 'Casa <Pérez>',
  weekStart: '2027-01-11',
  items: [
    { name: 'Jitomate', quantity: '2 kg', store: 'tianguis' },
    { name: 'Leche', quantity: null, store: 'super' },
  ],
  events: [{ date: '2027-01-12', label: '8:00 a.m.', title: 'Escuela de Sofía', who: 'Sofía' }],
  cultural: [{ date: '2027-01-12', name: 'Día de Reyes' }],
};
const day = (d: string) => `día ${d}`;

describe('correo del plan', () => {
  const mail = buildPlanEmail(snap, 'Rosa', tr, day, '11 al 17 de enero');
  it('incluye la lista por tienda y la semana en texto y en HTML', () => {
    for (const body of [mail.text, mail.html]) {
      expect(body).toContain('Jitomate');
      expect(body).toContain('2 kg');
      expect(body).toContain('Leche');
      expect(body).toContain('Escuela de Sofía');
      expect(body).toContain('Día de Reyes');
    }
    expect(mail.text).toContain('Tianguis');
    expect(mail.subject).toBe('Plan de Casa <Pérez>: semana del 11 al 17 de enero');
  });
  it('escapa el HTML de los datos de la persona', () => {
    expect(mail.html).not.toContain('Casa <Pérez>');
    expect(mail.html).toContain('Casa &lt;Pérez&gt;');
  });
  it('saluda por nombre y dice cuando no hay nada', () => {
    const empty = buildPlanEmail({ ...snap, items: [], events: [], cultural: [] }, 'Luis', tr, day, 'x');
    expect(empty.text).toContain('Hola, Luis.');
    expect(empty.text).toContain('No hay nada en la lista.');
    expect(empty.text).toContain('No hay eventos.');
  });
});
