export type PlanSnapshot = {
  household: string;
  weekStart: string;
  items: { name: string; quantity: string | null; store: 'tianguis' | 'super' }[];
  events: { date: string; label: string; title: string; who: string }[];
  cultural: { date: string; name: string }[];
  /** Pagos que vencen en la semana (sin montos). Opcional: planes anteriores no lo traen. */
  bills?: { date: string; name: string }[];
  /** Tareas de la semana. Opcional: planes anteriores no lo traen. */
  chores?: { date: string; title: string; who: string }[];
};

type Tr = (key: string, values?: Record<string, string | number>) => string;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Correo del plan: lista por tienda y semana por día. Texto plano y HTML con los mismos datos. */
export function buildPlanEmail(
  snap: PlanSnapshot,
  recipient: string,
  t: Tr,
  dayLabel: (date: string) => string,
  weekLabel: string,
  opts: { kind?: 'plan' | 'monday' | 'auto'; link?: string | null } = {},
) {
  const kind = opts.kind ?? 'plan';
  const link = opts.link ?? null;
  const stores = (['tianguis', 'super'] as const).map((s) => ({
    name: t(`stores.${s}`),
    items: snap.items.filter((i) => i.store === s),
  }));
  const days = [...new Set([...snap.events.map((e) => e.date), ...snap.cultural.map((c) => c.date)])].sort();
  const itemLine = (i: PlanSnapshot['items'][number]) => (i.quantity ? `${i.name} (${i.quantity})` : i.name);

  const subject =
    kind === 'monday'
      ? t('email.mondaySubject', { household: snap.household })
      : t('email.subject', { household: snap.household, week: weekLabel });
  const intro =
    kind === 'monday'
      ? t('email.mondayIntro', { name: recipient, week: weekLabel })
      : t('email.intro', { name: recipient, week: weekLabel });
  const note = kind === 'auto' ? t('email.autoNote') : null;

  const textParts: string[] = [intro, ...(note ? ['', note] : []), '', t('email.listTitle').toUpperCase()];
  for (const s of stores) {
    if (s.items.length === 0) continue;
    textParts.push('', s.name, ...s.items.map((i) => `- ${itemLine(i)}`));
  }
  if (snap.items.length === 0) textParts.push('', t('email.noItems'));
  textParts.push('', t('email.weekTitle').toUpperCase());
  if (days.length === 0) textParts.push('', t('email.noEvents'));
  for (const d of days) {
    textParts.push('', dayLabel(d));
    for (const c of snap.cultural.filter((x) => x.date === d)) textParts.push(`* ${c.name}`);
    for (const e of snap.events.filter((x) => x.date === d)) textParts.push(`- ${e.label} ${e.title} (${e.who})`);
  }
  const chores = snap.chores ?? [];
  if (chores.length > 0) {
    textParts.push('', t('email.choresTitle').toUpperCase());
    for (const c of chores) textParts.push(`- ${dayLabel(c.date)}: ${c.title} (${c.who})`);
  }
  const bills = snap.bills ?? [];
  if (bills.length > 0) {
    textParts.push('', t('email.billsTitle').toUpperCase());
    for (const b of bills) textParts.push(`- ${dayLabel(b.date)}: ${b.name}`);
  }
  if (link) textParts.push('', t('email.viewLink', { url: link }));
  textParts.push('', t('email.footer', { household: snap.household }));

  const li = (s: string) => `<li style="margin:2px 0">${esc(s)}</li>`;
  const h = (s: string) => `<h2 style="font-size:18px;color:#0F4C45;margin:24px 0 8px">${esc(s)}</h2>`;
  const html = [
    '<div style="font-family:Arial,Helvetica,sans-serif;color:#14201E;background:#F7F9F7;padding:20px;max-width:560px;margin:auto">',
    `<h1 style="font-size:22px;color:#0F4C45;margin:0 0 12px">${esc(subject)}</h1>`,
    `<p>${esc(intro)}</p>`,
    note ? `<p style="color:#5A6B68">${esc(note)}</p>` : '',
    h(t('email.listTitle')),
    snap.items.length === 0 ? `<p>${esc(t('email.noItems'))}</p>` : '',
    ...stores
      .filter((s) => s.items.length > 0)
      .map((s) => `<p style="margin:12px 0 4px;font-weight:bold">${esc(s.name)}</p><ul style="margin:0;padding-left:20px">${s.items.map((i) => li(itemLine(i))).join('')}</ul>`),
    h(t('email.weekTitle')),
    days.length === 0 ? `<p>${esc(t('email.noEvents'))}</p>` : '',
    ...days.map(
      (d) =>
        `<p style="margin:12px 0 4px;font-weight:bold">${esc(dayLabel(d))}</p><ul style="margin:0;padding-left:20px">${[
          ...snap.cultural.filter((x) => x.date === d).map((c) => li(c.name)),
          ...snap.events.filter((x) => x.date === d).map((e) => li(`${e.label} ${e.title} (${e.who})`)),
        ].join('')}</ul>`,
    ),
    ...(chores.length > 0
      ? [h(t('email.choresTitle')), `<ul style="margin:0;padding-left:20px">${chores.map((c) => li(`${dayLabel(c.date)}: ${c.title} (${c.who})`)).join('')}</ul>`]
      : []),
    ...(bills.length > 0
      ? [h(t('email.billsTitle')), `<ul style="margin:0;padding-left:20px">${bills.map((b) => li(`${dayLabel(b.date)}: ${b.name}`)).join('')}</ul>`]
      : []),
    link
      ? `<p style="margin-top:20px"><a href="${esc(link)}" style="color:#0F4C45;font-weight:bold">${esc(t('email.viewLinkText'))}</a></p>`
      : '',
    `<p style="margin-top:24px;color:#5A6B68;font-size:14px">${esc(t('email.footer', { household: snap.household }))}</p>`,
    '</div>',
  ].join('');

  return { subject, text: textParts.join('\n'), html };
}
