import { expect, test, type Page } from '@playwright/test';
import { todayInTz } from '../../src/lib/onboarding/time';
import { goTo, newHousehold, t } from './helpers';

const noOverflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('la campana concentra los avisos, cuenta los no leídos y se limpia al leerlos', async ({ page }) => {
  await newHousehold(page, 'Campana');
  await goTo(page, t.nav.finance);
  await page.getByRole('navigation', { name: t.finance.tabs.label }).getByRole('link', { name: t.finance.tabs.bills }).click();
  await page.getByRole('button', { name: t.finance.add }).click();
  const dialog = page.getByRole('dialog', { name: t.finance.addTitle });
  await dialog.getByRole('button', { name: t.finance.catalog.luz }).click();
  await dialog.getByLabel(t.finance.fieldDay).fill(String(todayInTz(new Date(), 'America/Mexico_City').d));
  await dialog.getByRole('button', { name: t.finance.save }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  const bell = page.getByRole('button', { name: /Abrir avisos, 2 sin leer/ });
  await expect(bell).toBeVisible();
  expect(await noOverflow(page)).toBe(true);

  await bell.click();
  const panel = page.getByRole('region', { name: t.bell.title });
  await expect(panel.getByText('Luz vence hoy.')).toBeVisible();
  await expect(panel.getByText(/Luz venció hace \d+ días/)).toBeVisible(); // el mes pasado quedó sin pagar
  if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/campana-${test.info().project.name}.png` });
  await panel.getByRole('button', { name: t.bell.markAll }).click();
  await expect(page.getByRole('button', { name: t.bell.button, exact: true })).toBeVisible();
  await expect(panel.getByText('Luz vence hoy.')).toBeVisible(); // sigue en la lista, ya como leído

  // Escape cierra y devuelve el foco a la campana.
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page.getByRole('button', { name: t.bell.button, exact: true })).toBeFocused();
});

test('sin pendientes, la campana muestra que todo está al día', async ({ page }) => {
  await newHousehold(page, 'Tranquilo');
  await page.getByRole('button', { name: t.bell.button, exact: true }).click();
  await expect(page.getByText(t.bell.empty.title)).toBeVisible();
});
