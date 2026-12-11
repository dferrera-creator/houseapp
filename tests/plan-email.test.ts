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

describe('enlace y tipos de aviso', () => {
  const url = 'https://casa.example/p/abc123';
  it('el correo del plan lleva el enlace en texto y en HTML, escapado', () => {
    const m = buildPlanEmail(snap, 'Rosa', tr, day, 'x', { link: `${url}?a=1&b=2` });
    expect(m.text).toContain(`${url}?a=1&b=2`);
    expect(m.html).toContain(`href="${url}?a=1&amp;b=2"`);
  });
  it('sin enlace no aparece ningún vínculo', () => {
    const m = buildPlanEmail(snap, 'Rosa', tr, day, 'x');
    expect(m.html).not.toContain('<a ');
    expect(m.text).not.toContain('http');
  });
  it('el resumen del lunes tiene su propio asunto y saludo', () => {
    const m = buildPlanEmail(snap, 'Rosa', tr, day, 'x', { kind: 'monday', link: url });
    expect(m.subject).toBe('Esta semana en Casa <Pérez>');
    expect(m.text).toContain('Buen lunes, Rosa.');
  });
  it('el envío automático avisa que salió solo', () => {
    const m = buildPlanEmail(snap, 'Rosa', tr, day, 'x', { kind: 'auto' });
    expect(m.text).toContain('se envió solo');
    expect(m.subject).toBe('Plan de Casa <Pérez>: semana del x');
  });
});

describe('correo con pagos de la semana', () => {
  const t = (k: string, v?: Record<string, string | number>) => (v ? `${k} ${JSON.stringify(v)}` : k);
  const snap = { household: 'Casa', weekStart: '2027-03-08', items: [], events: [], cultural: [], bills: [{ date: '2027-03-10', name: 'Luz' }] };
  it('lista los pagos en texto y HTML', () => {
    const m = buildPlanEmail(snap, 'Ana', t, (d) => d, 'semana');
    expect(m.text).toContain('EMAIL.BILLSTITLE');
    expect(m.text).toContain('- 2027-03-10: Luz');
    expect(m.html).toContain('2027-03-10: Luz');
  });
  it('sin pagos no agrega la sección', () => {
    const m = buildPlanEmail({ ...snap, bills: undefined }, 'Ana', t, (d) => d, 'semana');
    expect(m.text).not.toContain('BILLSTITLE');
  });
});

describe('correo con tareas de la semana', () => {
  const t = (k: string, v?: Record<string, string | number>) => (v ? `${k} ${JSON.stringify(v)}` : k);
  const snap = { household: 'Casa', weekStart: '2027-03-08', items: [], events: [], cultural: [], chores: [{ date: '2027-03-09', title: 'Basura', who: 'Ana' }] };
  it('lista las tareas con responsable', () => {
    const m = buildPlanEmail(snap, 'Ana', t, (d) => d, 'semana');
    expect(m.text).toContain('- 2027-03-09: Basura (Ana)');
    expect(m.html).toContain('2027-03-09: Basura (Ana)');
  });
});
