import { expect, test } from '@playwright/test';
import { addDays, todayInTz, ymdToString, zonedTimeToUtc } from '../../src/lib/onboarding/time';
import { planTargetWeek } from '../../src/lib/ritual/week';
import { newHousehold, t, waitForMail } from './helpers';

const noOverflow = (p: import('@playwright/test').Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('el enlace muestra el plan sin sesión, oculta menores, y deja de funcionar al desactivarlo', async ({ page, browser }) => {
  const adminEmail = await newHousehold(page, 'Rosa', { kids: [{ name: 'Sofía', age: 7 }] });
  await page.getByRole('link', { name: t.nav.plan }).click();
  await page.getByRole('link', { name: t.plan.continue }).click();
  await expect(page.getByRole('heading', { level: 1, name: t.plan.steps.calendar })).toBeVisible();
  await page.getByRole('button', { name: t.calendar.add }).click();
  const dialog = page.getByRole('dialog', { name: t.calendar.addTitle });
  await dialog.getByLabel(t.calendar.fieldTitle).fill('Dentista de Sofía');
  await dialog.getByRole('button', { name: t.calendar.save }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: t.plan.continue }).click();
  await expect(page.getByRole('heading', { level: 1, name: t.plan.steps.send })).toBeVisible();
  // Antes de enviar, todavía no hay enlace.
  await expect(page.getByText(t.share.none)).toBeVisible();
  await page.getByRole('button', { name: t.plan.send }).click();
  await expect(page.getByText(t.plan.sent, { exact: true })).toBeVisible();

  expect(await noOverflow(page)).toBe(true); // paso 3 con enlace y avisos, sin desbordar
  const url = (await page.getByTestId('enlace-url').textContent())!.trim();
  expect(url).toMatch(/\/p\/[A-Za-z0-9_-]{32}$/);

  // El correo lleva el mismo enlace.
  expect(await waitForMail(adminEmail, 'Dentista de Sofía')).toContain(url);

  // Una persona sin cuenta ni sesión abre el enlace.
  const guest = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
  const view = await guest.newPage();
  await view.goto(url);
  await expect(view.getByRole('heading', { level: 1, name: t.share.viewTitle.replace('{household}', 'Casa Rosa') })).toBeVisible();
  await expect(view.getByText(/Dentista de un peque/)).toBeVisible();
  await expect(view.locator('body')).not.toContainText('Sofía');
  await expect(view.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  await expect(view.getByRole('button')).toHaveCount(0); // solo lectura
  expect(await noOverflow(view)).toBe(true);

  // El administrador activa los nombres de menores.
  await page.getByLabel(t.share.showKids).check();
  await page.getByRole('button', { name: t.share.save, exact: true }).click();
  await expect(async () => {
    await view.reload();
    await expect(view.getByText(/Dentista de Sofía/)).toBeVisible({ timeout: 1500 });
  }).toPass();

  // Desactivar: el enlace ya no sirve.
  await page.getByRole('button', { name: t.share.deactivate }).click();
  await expect(page.getByText(t.share.none)).toBeVisible();
  await expect(async () => {
    await view.reload();
    await expect(view.getByRole('heading', { level: 1, name: t.share.inactiveTitle })).toBeVisible({ timeout: 1500 });
  }).toPass();
  await view.goto(url.replace(/\/p\/.*/, '/p/' + 'x'.repeat(32)));
  await expect(view.getByRole('heading', { level: 1, name: t.share.inactiveTitle })).toBeVisible();
  await guest.close();
});

const MAIL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';
const CRON = process.env.CRON_SECRET ?? 'e2e-cron-secret-0123456789';

async function textsTo(email: string): Promise<string[]> {
  const list = await (await fetch(`${MAIL}/api/v1/messages`)).json();
  const mine = (list.messages ?? []).filter((m: { To: { Address: string }[] }) => m.To.some((x) => x.Address.toLowerCase() === email.toLowerCase()));
  return Promise.all(mine.map(async (m: { ID: string }) => ((await (await fetch(`${MAIL}/api/v1/message/${m.ID}`)).json()).Text ?? '') as string));
}

test('el envío automático del domingo y el resumen del lunes salen una sola vez', async ({ page, request }) => {
  const adminEmail = await newHousehold(page, 'Rosa');

  // Semana que se planea (lunes siguiente en hora de México) y los dos instantes en que toca avisar.
  const today = todayInTz(new Date(), 'America/Mexico_City');
  const target = planTargetWeek(today);
  const sundayNight = zonedTimeToUtc(addDays(target, -1), 20, 30, 'America/Mexico_City').toISOString();
  const mondayMorning = zonedTimeToUtc(target, 8, 30, 'America/Mexico_City').toISOString();
  const prevWeek = ymdToString(addDays(target, -7));
  const cron = (now: string, token = CRON) =>
    request.get(`/api/cron/avisos?now=${encodeURIComponent(now)}`, { headers: { authorization: `Bearer ${token}` } });

  // Sin la llave correcta no hay nada.
  expect((await cron(sundayNight, 'incorrecta-incorrecta-1')).status()).toBe(401);

  // Un evento en la semana que se planea.
  await page.getByRole('link', { name: t.nav.plan }).click();
  await page.getByRole('link', { name: t.plan.continue }).click();
  await page.getByRole('button', { name: t.calendar.add }).click();
  const dialog = page.getByRole('dialog', { name: t.calendar.addTitle });
  await dialog.getByLabel(t.calendar.fieldTitle).fill('Dentista');
  await dialog.getByRole('button', { name: t.calendar.save }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: t.plan.continue }).click();
  await expect(page.getByRole('heading', { level: 1, name: t.plan.steps.send })).toBeVisible();

  // Los avisos automáticos se ofrecen después de un primer envío manual (aquí, de la semana pasada).
  await expect(page.getByRole('heading', { name: t.notifications.title })).toHaveCount(0);
  const beforeManual = (await textsTo(adminEmail)).length; // incluye el código de acceso
  await page.locator('input[name=week]').evaluate((el, v) => ((el as HTMLInputElement).value = v), prevWeek);
  await page.getByRole('button', { name: t.plan.send }).click();
  await expect(page.getByText(t.plan.sent, { exact: true })).toBeVisible();
  await expect.poll(async () => (await textsTo(adminEmail)).length).toBe(beforeManual + 1);
  const afterManual = beforeManual + 1;

  await expect(page.getByRole('heading', { name: t.notifications.title })).toBeVisible();
  await page.getByLabel(t.notifications.autoSend).check();
  await page.getByRole('button', { name: t.notifications.save }).click();
  await expect(page.getByText(t.notifications.saved)).toBeVisible();

  // Domingo 8:30 p.m.: sale el plan solo. Una segunda corrida no repite.
  const first = await (await cron(sundayNight)).json();
  expect(first.auto.sent).toBeGreaterThanOrEqual(1);
  await expect.poll(async () => (await textsTo(adminEmail)).length).toBe(afterManual + 1);
  const autoText = (await textsTo(adminEmail)).find((x) => x.includes('se envió solo'));
  expect(autoText).toContain('Dentista');
  await cron(sundayNight);
  await new Promise((r) => setTimeout(r, 1000));
  expect((await textsTo(adminEmail)).length).toBe(afterManual + 1);

  // Lunes 8:30 a.m.: llega el resumen, una sola vez.
  await cron(mondayMorning);
  await expect.poll(async () => (await textsTo(adminEmail)).filter((x) => x.includes('Buen lunes, Rosa.')).length).toBe(1);
  await cron(mondayMorning);
  await new Promise((r) => setTimeout(r, 1000));
  expect((await textsTo(adminEmail)).filter((x) => x.includes('Buen lunes, Rosa.'))).toHaveLength(1);
});
