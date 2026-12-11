import { expect, test, type Page } from '@playwright/test';
import { addDays, todayInTz, ymdToString } from '../../src/lib/onboarding/time';
import { goTo, newHousehold, t } from './helpers';

const noOverflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const today = () => todayInTz(new Date(), 'America/Mexico_City');

test('mascotas: agregar, registrar vacuna y pesos, ver gráfica y quitar', async ({ page }) => {
  await newHousehold(page, 'Paula');
  await goTo(page, t.nav.pets);
  await expect(page.getByRole('heading', { level: 1, name: t.pets.title })).toBeVisible();
  await expect(page.getByText(t.pets.empty.title)).toBeVisible();

  await page.getByRole('button', { name: t.pets.add }).click();
  const dialog = page.getByRole('dialog', { name: t.pets.addTitle });
  await dialog.getByLabel(t.pets.fields.name).fill('Canela');
  await dialog.getByLabel(t.pets.fields.breed).fill('Criolla');
  await dialog.getByRole('button', { name: t.pets.save }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: t.pets.open.replace('{name}', 'Canela') }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Canela' })).toBeVisible();
  await expect(page.getByText(t.pets.weight.need)).toBeVisible();

  // Vacuna vencida hace 3 días: aparece como "Vencido".
  const past = ymdToString(addDays(today(), -3));
  const before = ymdToString(addDays(today(), -30));
  await page.getByRole('button', { name: t.pets.record.add }).click();
  const rec = page.getByRole('dialog', { name: t.pets.record.addTitle });
  await rec.getByLabel(t.pets.record.title).fill('Rabia');
  await rec.getByLabel(t.pets.record.date, { exact: true }).fill(before);
  await rec.getByLabel(t.pets.record.next).fill(past);
  await rec.getByRole('button', { name: t.pets.record.save }).click();
  await expect(rec).toBeHidden();
  await expect(page.getByText(t.pets.care.state.overdue)).toBeVisible();

  // Dos pesos → gráfica.
  for (const [kg, date] of [['10', before], ['10.5', past]] as const) {
    await page.getByRole('button', { name: t.pets.record.add }).click();
    const w = page.getByRole('dialog', { name: t.pets.record.addTitle });
    await w.getByLabel(t.pets.record.kind).selectOption('peso');
    await w.getByLabel(t.pets.record.title).fill('Pesaje');
    await w.getByLabel(t.pets.record.date, { exact: true }).fill(date);
    await w.getByLabel(t.pets.record.weight).fill(kg);
    await w.getByRole('button', { name: t.pets.record.save }).click();
    await expect(w).toBeHidden();
  }
  await expect(page.getByRole('img', { name: t.pets.weight.chart.replace('{name}', 'Canela') })).toBeVisible();
  expect(await noOverflow(page)).toBe(true);

  // La lista muestra el cuidado vencido.
  await goTo(page, t.nav.pets);
  await expect(page.getByText(t.pets.care.state.overdue).first()).toBeVisible();
  expect(await noOverflow(page)).toBe(true);

  // Quitar la mascota.
  await page.getByRole('link', { name: t.pets.open.replace('{name}', 'Canela') }).click();
  await page.getByRole('button', { name: t.pets.remove }).click();
  await page.getByRole('dialog', { name: t.pets.removeTitle.replace('{name}', 'Canela') }).getByRole('button', { name: t.pets.remove }).click();
  await expect(page.getByText(t.pets.empty.title)).toBeVisible();
});

test('mascotas: el peso es obligatorio al registrar un pesaje', async ({ page }) => {
  await newHousehold(page, 'Rodrigo');
  await goTo(page, t.nav.pets);
  await page.getByRole('button', { name: t.pets.add }).click();
  await page.getByRole('dialog', { name: t.pets.addTitle }).getByLabel(t.pets.fields.name).fill('Michi');
  await page.getByRole('dialog', { name: t.pets.addTitle }).getByRole('button', { name: t.pets.save }).click();
  await page.getByRole('link', { name: t.pets.open.replace('{name}', 'Michi') }).click();
  await page.getByRole('button', { name: t.pets.record.add }).click();
  const w = page.getByRole('dialog', { name: t.pets.record.addTitle });
  await w.getByLabel(t.pets.record.kind).selectOption('peso');
  await w.getByLabel(t.pets.record.title).fill('Pesaje');
  await w.getByRole('button', { name: t.pets.record.save }).click();
  await expect(w.getByText(t.pets.errors.weight)).toBeVisible();
});
