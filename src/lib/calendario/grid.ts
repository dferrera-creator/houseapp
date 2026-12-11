import { addDays, parseYmd, weekday, ymdToString, type YMD } from '@/lib/onboarding/time';
import { mondayOf } from '@/lib/ritual/week';

export type Vista = 'mes' | 'semana' | 'dia';

/** Semanas (lunes a domingo) que cubren el mes `m` del año `y`: 4 a 6 filas de 7 días. */
export function monthGrid(y: number, m: number): { date: string; inMonth: boolean }[][] {
  const first: YMD = { y, m, d: 1 };
  const start = mondayOf(first);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const end: YMD = { y, m, d: last };
  const weeks: { date: string; inMonth: boolean }[][] = [];
  for (let w = start; ymdToString(w) <= ymdToString(end); w = addDays(w, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => {
      const d = addDays(w, i);
      return { date: ymdToString(d), inMonth: d.m === m && d.y === y };
    }));
  }
  return weeks;
}

export type TimedBlock<T> = { item: T; startMin: number; endMin: number; lane: number; lanes: number };

/**
 * Coloca eventos con hora dentro de un día, como en Google Calendar: los que se traslapan se
 * reparten en columnas ("carriles"). Duración mínima de 30 min para que se pueda tocar; sin hora
 * de fin se asume 1 h. Todo se recorta a 0–1440 minutos.
 */
export function layoutDay<T>(items: { item: T; startMin: number; endMin: number | null }[]): TimedBlock<T>[] {
  const sorted = items
    .map((i) => {
      const s = Math.max(0, Math.min(1439, i.startMin));
      const e = Math.min(1440, Math.max(s + 30, i.endMin ?? s + 60));
      return { item: i.item, startMin: s, endMin: e };
    })
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  const out: TimedBlock<T>[] = [];
  let cluster: TimedBlock<T>[] = [];
  let clusterEnd = -1;
  const laneEnds: number[] = [];
  const flush = () => {
    for (const b of cluster) b.lanes = laneEnds.length;
    out.push(...cluster);
    cluster = [];
    laneEnds.length = 0;
  };
  for (const e of sorted) {
    if (cluster.length > 0 && e.startMin >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= e.startMin);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = e.endMin;
    cluster.push({ ...e, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, e.endMin);
  }
  flush();
  return out;
}

/** Fecha de referencia para navegar: la dada si es válida, si no hoy. */
export function parseDate(s: string | undefined | null): YMD | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = parseYmd(s);
  const back = new Date(Date.UTC(d.y, d.m - 1, d.d));
  return back.getUTCFullYear() === d.y && back.getUTCMonth() === d.m - 1 && back.getUTCDate() === d.d ? d : null;
}

/** Navegación: mueve la fecha según la vista (mes, 7 días o 1 día). */
export function shiftDate(d: YMD, vista: Vista, dir: -1 | 1): YMD {
  if (vista === 'dia') return addDays(d, dir);
  if (vista === 'semana') return addDays(d, 7 * dir);
  const idx = d.y * 12 + (d.m - 1) + dir;
  const y = Math.floor(idx / 12);
  const m = (idx % 12) + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { y, m, d: Math.min(d.d, last) };
}

export const isoWeekday = (d: YMD) => weekday(d);
