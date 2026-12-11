import { expect, test } from '@playwright/test';
import { newHousehold, t, waitForMail } from './helpers';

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

  // El administrador activa los nombres de menores.
  await page.getByLabel(t.share.showKids).check();
  await page.getByRole('button', { name: t.share.save }).click();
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
