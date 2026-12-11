import { describe, expect, it } from 'vitest';
import { autoSendBlocker, autoSendDue, mondaySummaryDue } from '@/lib/avisos/due';

const MX = 'America/Mexico_City'; // UTC-6 en febrero de 2027 (sin horario de verano)
const at = (iso: string) => new Date(iso);

describe('mondaySummaryDue', () => {
  it('antes de las 8:00 locales del lunes no toca', () => {
    expect(mondaySummaryDue(at('2027-02-08T13:59:00Z'), MX)).toBeNull(); // 7:59
  });
  it('desde las 8:00 locales del lunes toca, con la semana de ese lunes', () => {
    expect(mondaySummaryDue(at('2027-02-08T14:00:00Z'), MX)).toBe('2027-02-08');
    expect(mondaySummaryDue(at('2027-02-09T05:30:00Z'), MX)).toBe('2027-02-08'); // lunes 23:30 local
  });
  it('otros días no toca', () => {
    expect(mondaySummaryDue(at('2027-02-09T15:00:00Z'), MX)).toBeNull();
    expect(mondaySummaryDue(at('2027-02-07T20:00:00Z'), MX)).toBeNull();
  });
  it('usa la zona del hogar, no UTC', () => {
    // 2027-02-08 03:00Z es domingo por la noche en México y lunes en Madrid (04:00 locales)
    expect(mondaySummaryDue(at('2027-02-08T03:00:00Z'), MX)).toBeNull();
    expect(mondaySummaryDue(at('2027-02-08T07:00:00Z'), 'Europe/Madrid')).toBe('2027-02-08'); // 8:00 locales
  });
});

describe('autoSendDue', () => {
  it('el domingo antes de las 20:00 no toca', () => {
    expect(autoSendDue(at('2027-02-08T01:59:00Z'), MX)).toBeNull(); // dom 19:59
  });
  it('desde las 20:00 locales del domingo toca, con la semana del lunes siguiente', () => {
    expect(autoSendDue(at('2027-02-08T02:00:00Z'), MX)).toBe('2027-02-08'); // dom 7 feb 20:00
    expect(autoSendDue(at('2027-02-08T05:59:00Z'), MX)).toBe('2027-02-08'); // dom 23:59
  });
  it('el lunes y otros días no toca', () => {
    expect(autoSendDue(at('2027-02-08T06:00:00Z'), MX)).toBeNull(); // lunes 00:00
    expect(autoSendDue(at('2027-02-10T03:00:00Z'), MX)).toBeNull();
  });
  it('cruza fin de año', () => {
    expect(autoSendDue(at('2027-01-04T02:00:00Z'), MX)).toBe('2027-01-04'); // dom 3 ene 20:00
    expect(autoSendDue(at('2027-01-01T02:00:00Z'), MX)).toBeNull(); // jueves 31 dic
  });
});


describe('autoSendBlocker', () => {
  it('manda solo cuando no se ha enviado y la lista tiene algo', () => {
    expect(autoSendBlocker({ alreadySent: false, hasList: true, itemCount: 3 })).toBeNull();
  });
  it('no repite un plan enviado a mano', () => {
    expect(autoSendBlocker({ alreadySent: true, hasList: true, itemCount: 3 })).toBe('already_sent');
  });
  it('nunca sale con la lista vacía ni sin lista', () => {
    expect(autoSendBlocker({ alreadySent: false, hasList: true, itemCount: 0 })).toBe('empty_list');
    expect(autoSendBlocker({ alreadySent: false, hasList: false, itemCount: 0 })).toBe('no_list');
  });
});
