import { addDays, parseYmd, ymdToString } from '@/lib/onboarding/time';

export type Chore = {
  id: string;
  title: string;
  member_id: string | null;
  recurrence: 'none' | 'weekly';
  /** 0 = domingo ... 6 = sábado. */
  weekday: number;
  week_start: string | null;
  active: boolean;
};
export type ChoreOccurrence = Chore & { date: string; done: boolean };

/** Fecha de `weekday` dentro de la semana que empieza el lunes `weekStart`. */
export function dateOfWeekday(weekStart: string, weekday: number): string {
  const offset = (weekday + 6) % 7; // lunes = 0 ... domingo = 6
  return ymdToString(addDays(parseYmd(weekStart), offset));
}

/** Tareas que tocan en la semana, ordenadas por día y título, con su estado. */
export function choresForWeek(chores: Chore[], doneChoreIds: Iterable<string>, weekStart: string): ChoreOccurrence[] {
  const done = new Set(doneChoreIds);
  return chores
    .filter((c) => c.active && (c.recurrence === 'weekly' || c.week_start === weekStart))
    .map((c) => ({ ...c, date: dateOfWeekday(weekStart, c.weekday), done: done.has(c.id) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, 'es'));
}

export type Progress = { count: number; goal: number; pct: number; reached: boolean; daysLeft: number; ended: boolean };

const dayNum = (s: string) => {
  const { y, m, d } = parseYmd(s);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};

/** Avance conjunto de un reto. Sin posiciones ni comparaciones entre personas. */
export function challengeProgress(goal: number, count: number, endsOn: string, today: string): Progress {
  const g = Math.max(1, goal);
  const daysLeft = dayNum(endsOn) - dayNum(today);
  return {
    count,
    goal: g,
    pct: Math.min(100, Math.floor((count / g) * 100)),
    reached: count >= g,
    daysLeft: Math.max(0, daysLeft),
    ended: daysLeft < 0,
  };
}
