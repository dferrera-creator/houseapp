import { expect, test, type Page } from '@playwright/test';
import { addDays, todayInTz, weekday, ymdToString } from '../../src/lib/onboarding/time';
import { newHousehold, t, waitForMail } from './helpers';

const noOverflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const today = () => todayInTz(new Date(), 'America/Mexico_City');

test('finanzas: agregar un pago, marcarlo, editarlo y quitarlo, sin desbordar', async ({ page }) => {
  await newHousehold(page, 'Elena');
  await page.getByRole('link', { name: t.nav.finance }).click();
  await expect(page.getByRole('heading', { level: 1, name: t.finance.title })).toBeVisible();
  await expect(page.getByText(t.finance.empty)).toBeVisible();

  await page.getByRole('button', { name: t.finance.add }).click();
  const dialog = page.getByRole('dialog', { name: t.finance.addTitle });
  await dialog.getByRole('button', { name: t.finance.catalog.luz }).click(); // atajo
  await dialog.getByLabel(t.finance.fieldAmount).fill('450');
  await dialog.getByLabel(t.finance.fieldDay).fill(String(today().d)); // vence hoy
  await dialog.getByRole('button', { name: t.finance.save }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByText('Luz', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(t.finance.monthlyTotal.replace('{amount}', '$450'))).toBeVisible();
  expect(await noOverflow(page)).toBe(true);

  const dueCard = page.getByRole('listitem').filter({ hasText: t.finance.status.week });
  await expect(dueCard).toHaveCount(1);
  await dueCard.getByRole('button', { name: /Marcar Luz como pagado/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: t.finance.status.paid }).getByRole('button', { name: /Deshacer el pago de Luz/ })).toBeVisible();

  // Editar el nombre.
  await page.getByRole('button', { name: t.finance.editAria.replace('{name}', 'Luz') }).click();
  const edit = page.getByRole('dialog', { name: t.finance.editTitle.replace('{name}', 'Luz') });
  await edit.getByLabel(t.finance.fieldName).fill('Luz CFE');
  await edit.getByRole('button', { name: t.finance.save }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByText('Luz CFE').first()).toBeVisible();

  // Validación: monto no numérico.
  await page.getByRole('button', { name: t.finance.add }).click();
  const bad = page.getByRole('dialog', { name: t.finance.addTitle });
  await bad.getByLabel(t.finance.fieldName).fill('Agua');
  await bad.getByLabel(t.finance.fieldAmount).fill('mucho');
  await bad.getByRole('button', { name: t.finance.save }).click();
  await expect(bad.getByText(t.finance.errors.amount)).toBeVisible();
  
  await page.reload();
  await page.getByRole('button', { name: t.finance.removeAria.replace('{name}', 'Luz CFE') }).click();
  await page.getByRole('dialog').getByRole('button', { name: t.finance.remove }).click();
  await expect(page.getByText(t.finance.empty)).toBeVisible();
});

test('tareas: crear, marcar hecha, aparecer en el correo del plan, y reto familiar', async ({ page }) => {
  const email = await newHousehold(page, 'Mario');
  await page.getByRole('link', { name: t.nav.chores }).click();
  await expect(page.getByRole('heading', { level: 1, name: t.chores.title })).toBeVisible();
  await expect(page.getByText(t.chores.empty)).toBeVisible();

  await page.getByRole('button', { name: t.chores.add }).click();
  const dialog = page.getByRole('dialog', { name: t.chores.addTitle });
  await dialog.getByLabel(t.chores.fieldTitle).fill('Sacar la basura');
  await dialog.getByLabel(t.chores.fieldDay).selectOption(String(weekday(today())));
  await dialog.getByRole('button', { name: t.chores.save }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Sacar la basura', { exact: true })).toBeVisible();
  await expect(page.getByText(t.chores.progress.replace('{done}', '0').replace('{total}', '1'))).toBeVisible();

  await page.getByRole('button', { name: t.chores.markDoneAria.replace('{title}', 'Sacar la basura') }).click();
  await expect(page.getByText(t.chores.progress.replace('{done}', '1').replace('{total}', '1'))).toBeVisible();
  await page.getByRole('button', { name: t.chores.undoAria.replace('{title}', 'Sacar la basura') }).click();
  await expect(page.getByText(t.chores.progress.replace('{done}', '0').replace('{total}', '1'))).toBeVisible();
  expect(await noOverflow(page)).toBe(true);

  // Reto: crear, sumar un punto (solo uno al día) y cerrar.
  await expect(page.getByText(t.chores.challenge.none)).toBeVisible();
  await page.getByRole('button', { name: t.chores.challenge.create }).click();
  const reto = page.getByRole('dialog', { name: t.chores.challenge.createTitle });
  await reto.getByLabel(t.chores.challenge.fieldTitle).fill('Leer 10 minutos');
  await reto.getByLabel(t.chores.challenge.fieldGoal).fill('3');
  await reto.getByLabel(t.chores.challenge.fieldEnds).fill(ymdToString(addDays(today(), 7)));
  await reto.getByRole('button', { name: t.chores.challenge.save }).click();
  await expect(reto).toBeHidden();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  await page.getByRole('button', { name: t.chores.challenge.add }).click();
  await expect(page.getByText(t.chores.challenge.added)).toBeVisible();
  await expect(page.getByText(t.chores.challenge.progress.replace('{count}', '1').replace('{goal}', '3'))).toBeVisible();
  await expect(page.getByRole('button', { name: t.chores.challenge.add })).toHaveCount(0);
  expect(await noOverflow(page)).toBe(true);

  // La tarea sale en el correo del plan.
  await page.getByRole('link', { name: t.nav.plan }).click();
  await page.getByRole('link', { name: t.plan.continue }).click();
  await page.getByRole('link', { name: t.plan.continue }).click();
  await page.getByRole('button', { name: t.plan.send }).click();
  await expect(page.getByText(t.plan.sent, { exact: true })).toBeVisible();
  expect(await waitForMail(email, 'Sacar la basura')).toContain('Sacar la basura');

  await page.getByRole('link', { name: t.nav.chores }).click();
  await page.getByRole('button', { name: t.chores.challenge.close }).click();
  await page.getByRole('dialog').getByRole('button', { name: t.chores.challenge.close }).click();
  await expect(page.getByText(t.chores.challenge.none)).toBeVisible();
});
