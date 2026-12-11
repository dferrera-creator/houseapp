import { describe, expect, it } from 'vitest';
import { buildNotices, type Input } from '@/lib/notificaciones/build';

const base: Input = { today: '2027-05-10', tomorrow: '2027-05-11', bills: [], care: [], chores: [], events: [], spent: new Map(), limits: new Map(), month: '2027-05', timeOf: () => '10:00' };
const bill = (over: Partial<{ id: string; days: number; status: 'overdue' | 'week' | 'soon' | 'later' | 'paid'; remind: number }>) => ({
  bill: { id: over.id ?? 'b1', name: 'Luz', amount_cents: null, frequency: 'monthly' as const, due_day: 1, due_month: null, remind_days: over.remind ?? 3, active: true },
  date: '2027-05-10', status: over.status ?? 'week', days: over.days ?? 0,
});

describe('avisos', () => {
  it('sin nada pendiente no hay avisos', () => {
    expect(buildNotices(base)).toEqual([]);
  });

  it('recibos: vencido, de hoy y por vencer; lo pagado o lejano no avisa', () => {
    const n = buildNotices({ ...base, bills: [bill({ id: 'a', days: -2, status: 'overdue' }), bill({ id: 'b', days: 0 }), bill({ id: 'c', days: 2, remind: 3 }), bill({ id: 'd', days: 9 }), bill({ id: 'e', days: 0, status: 'paid' })] });
    expect(n.map((x) => x.msg)).toEqual(['billOverdue', 'billToday', 'billSoon']);
    expect(n[0]).toMatchObject({ tone: 'mal', values: { name: 'Luz', count: 2 } });
  });

  it('lo vencido va antes que lo de hoy y lo de hoy antes que los eventos', () => {
    const n = buildNotices({
      ...base,
      bills: [bill({ days: 0 })],
      events: [{ id: 'e1', title: 'Dentista', date: '2027-05-10', startsAt: 'x', allDay: false }],
      chores: [{ id: 'c1', title: 'Basura', member_id: null, recurrence: 'none', weekday: 0, week_start: null, active: true, date: '2027-05-09', done: false }],
    });
    expect(n.map((x) => x.msg)).toEqual(['choreLate', 'billToday', 'eventTodayAt']);
  });

  it('tareas hechas o de días futuros no avisan', () => {
    const c = { id: 'c', title: 'T', member_id: null, recurrence: 'none' as const, weekday: 0, week_start: null, active: true };
    expect(buildNotices({ ...base, chores: [{ ...c, date: '2027-05-10', done: true }, { ...c, id: 'd', date: '2027-05-12', done: false }] })).toEqual([]);
  });

  it('mascotas: vencido, hoy y en la semana; más lejos no avisa', () => {
    const care = (id: string, days: number) => ({ record: { id, pet_id: 'p', kind: 'vacuna' as const, title: 'Rabia', done_on: '2027-01-01', next_due: '2027-05-10', weight_grams: null, cost_cents: null, notes: null }, due: '2027-05-10', days, state: 'soon' as const, petName: 'Canela' });
    expect(buildNotices({ ...base, care: [care('1', -3), care('2', 0), care('3', 5), care('4', 12)] }).map((x) => x.msg)).toEqual(['petOverdue', 'petToday', 'petSoon']);
  });

  it('eventos de hoy y de mañana, con y sin hora', () => {
    const n = buildNotices({ ...base, events: [
      { id: '1', title: 'A', date: '2027-05-10', startsAt: 'x', allDay: true },
      { id: '2', title: 'B', date: '2027-05-11', startsAt: 'x', allDay: false },
      { id: '3', title: 'C', date: '2027-05-12', startsAt: 'x', allDay: false },
    ] });
    expect(n.map((x) => x.msg)).toEqual(['eventToday', 'eventTomorrowAt']);
    expect(n[1]!.values.time).toBe('10:00');
  });

  it('presupuesto: avisa al llegar al 80 % y al pasarse, con clave distinta por estado', () => {
    const n = buildNotices({ ...base, limits: new Map([['despensa', 1000], ['ocio', 1000], ['hogar', 1000]]), spent: new Map([['despensa', 850], ['ocio', 1200], ['hogar', 100]]) });
    expect(n.map((x) => x.key)).toEqual(['budget:ocio:2027-05:over', 'budget:despensa:2027-05:near']);
  });

  it('la clave cambia con la fecha, así un aviso nuevo vuelve a aparecer', () => {
    const a = buildNotices({ ...base, bills: [{ ...bill({ days: 0 }), date: '2027-05-10' }] })[0]!.key;
    const b = buildNotices({ ...base, bills: [{ ...bill({ days: 0 }), date: '2027-06-10' }] })[0]!.key;
    expect(a).not.toBe(b);
  });
});
