import { generateShoppingList, generateWeek } from './generate';
import { todayInTz, ymdToString } from './time';
import type { Answers } from './types';

export type Translate = (key: string, values?: Record<string, string | number>) => string;

/** Lo que recibe la función SQL `save_onboarding`, con los textos ya en español. */
export function buildOnboardingPayload(a: Answers, now: Date, tz: string, t: Translate) {
  const today = todayInTz(now, tz);
  return {
    p_size: a.size,
    p_shop: a.shop,
    p_plan_day: a.planDay,
    p_week_start: ymdToString(today),
    p_kids: a.kids.map((k) => ({ name: k.name, age: k.age })),
    p_items: generateShoppingList(a).map((i) => ({
      name: t(`catalog.${i.id}`),
      quantity: t(`units.${i.unit}`, { n: i.qty }),
      category: i.category,
      store: i.store,
    })),
    p_events: generateWeek(a, today, tz).map((e) => ({
      title: t(`events.${e.titleKey}`, e.name ? { name: e.name } : {}),
      starts_at: e.startsAt,
      ends_at: e.endsAt,
      all_day: false,
      kind: e.kind,
      kid_index: e.kidIndex,
    })),
  };
}
