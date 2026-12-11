import { describe, expect, it } from 'vitest';
import { buildSnapshots, scrubNames } from '@/lib/ritual/snapshot';
import type { Occurrence } from '@/lib/ritual/week';

const dict: Record<string, string> = {
  'calendar.allDay': 'Todo el día',
  'calendar.everyone': 'Todos',
  'share.aKid': 'un peque',
};
const t = (k: string) => dict[k] ?? k;

const ev = (over: Partial<Occurrence>): Occurrence => ({
  id: 'e', title: 'Evento', starts_at: '2027-02-09T16:00:00Z', ends_at: null, all_day: false, member_id: null,
  recurrence: 'none', date: '2027-02-09', startsAt: '2027-02-09T16:00:00Z', endsAt: null, ...over,
});

describe('scrubNames', () => {
  it('cambia nombres completos y de pila, sin tocar otras palabras', () => {
    expect(scrubNames('Dentista de Mateo', ['Mateo Pérez'], 'un peque')).toBe('Dentista de un peque');
    expect(scrubNames('Cumple de mateo y Mateítos', ['Mateo'], 'un peque')).toBe('Cumple de un peque y Mateítos');
    expect(scrubNames('Mateo Pérez va al médico', ['Mateo Pérez'], 'un peque')).toBe('un peque va al médico');
  });
  it('no rompe con caracteres especiales de regex', () => {
    expect(scrubNames('Ana (C.) juega', ['Ana (C.)'], 'x')).toBe('x juega');
  });
});

describe('buildSnapshots', () => {
  const members = [
    { id: 'm1', display_name: 'Laura', birth_year: 1985 },
    { id: 'm2', display_name: 'Mateo', birth_year: 2016 },
    { id: 'm3', display_name: 'Sofía', birth_year: null },
  ];
  const base = { household: 'Casa Pérez', weekStart: '2027-02-08', tz: 'America/Mexico_City', year: 2027, members, t };

  it('la versión completa conserva nombres; la pública no deja ninguno de un menor', () => {
    const { full, scrubbed } = buildSnapshots({
      ...base,
      items: [{ name: 'Leche para Mateo', quantity: null, store: 'super' }],
      events: [ev({ title: 'Dentista de Mateo', member_id: 'm2' }), ev({ title: 'Junta', member_id: 'm1' })],
    });
    expect(JSON.stringify(full)).toContain('Mateo');
    expect(JSON.stringify(scrubbed)).not.toContain('Mateo');
    expect(scrubbed.events[0]).toMatchObject({ title: 'Dentista de un peque', who: 'un peque' });
    expect(scrubbed.events[1]).toMatchObject({ title: 'Junta', who: 'Laura' });
    expect(scrubbed.items[0]!.name).toBe('Leche para un peque');
  });

  it('un integrante sin año de nacimiento se trata como adulto', () => {
    const { scrubbed } = buildSnapshots({ ...base, items: [], events: [ev({ title: 'Cena', member_id: 'm3' })] });
    expect(scrubbed.events[0]!.who).toBe('Sofía');
  });

  it('un evento de todos aparece como Todos y el de todo el día lleva su etiqueta', () => {
    const { full } = buildSnapshots({ ...base, items: [], events: [ev({ all_day: true })] });
    expect(full.events[0]).toMatchObject({ who: 'Todos', label: 'Todo el día' });
  });

  it('un integrante que ya cumplió 18 deja de ocultarse', () => {
    const { scrubbed } = buildSnapshots({
      ...base,
      members: [{ id: 'm2', display_name: 'Mateo', birth_year: 2009 }],
      items: [],
      events: [ev({ title: 'Examen', member_id: 'm2' })],
    });
    expect(scrubbed.events[0]!.who).toBe('Mateo');
  });
});

describe('pagos de la semana en la instantánea', () => {
  const base = { household: 'Casa', weekStart: '2027-03-08', tz: 'America/Mexico_City', items: [], events: [], members: [{ id: 'k', display_name: 'Luna Pérez', birth_year: 2018 }], year: 2027, t: (k: string) => k };
  it('incluye nombre y fecha, nunca monto, y limpia nombres de menores en la versión pública', () => {
    const { full, scrubbed } = buildSnapshots({ ...base, bills: [{ date: '2027-03-10', name: 'Colegiatura de Luna' }] });
    expect(full.bills).toEqual([{ date: '2027-03-10', name: 'Colegiatura de Luna' }]);
    expect(scrubbed.bills?.[0]?.name).not.toContain('Luna');
    expect(JSON.stringify(full)).not.toMatch(/amount|cents/);
  });
  it('sin pagos no agrega la llave', () => {
    expect('bills' in buildSnapshots({ ...base, bills: [] }).full).toBe(false);
  });
});

describe('tareas de la semana en la instantánea', () => {
  const base = { household: 'Casa', weekStart: '2027-03-08', tz: 'America/Mexico_City', items: [], events: [], members: [{ id: 'k', display_name: 'Luna Pérez', birth_year: 2018 }, { id: 'a', display_name: 'Ana', birth_year: 1985 }], year: 2027, t: (k: string) => k };
  it('guarda quién y oculta al menor en la versión pública', () => {
    const { full, scrubbed } = buildSnapshots({ ...base, chores: [
      { date: '2027-03-09', title: 'Basura', member_id: 'k' },
      { date: '2027-03-10', title: 'Trastes de Luna', member_id: 'a' },
      { date: '2027-03-11', title: 'Regar', member_id: null },
    ] });
    expect(full.chores?.map((c) => c.who)).toEqual(['Luna Pérez', 'Ana', 'calendar.everyone']);
    expect(scrubbed.chores?.map((c) => c.who)).toEqual(['share.aKid', 'Ana', 'calendar.everyone']);
    expect(JSON.stringify(scrubbed.chores)).not.toContain('Luna');
  });
  it('sin tareas no agrega la llave', () => {
    expect('chores' in buildSnapshots({ ...base, chores: [] }).full).toBe(false);
  });
});
