import { expect, test } from '@playwright/test';
import { answerOnboarding, createHousehold, t } from './helpers';

const noOverflow = (p: import('@playwright/test').Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('la portada entra directo a la app, sin correo ni código', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: t.home.title })).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await page.getByRole('main').getByRole('button', { name: t.home.cta }).first().click();
  await createHousehold(page, 'Casa Directa', 'Diana');
  await answerOnboarding(page);
  await expect(page).toHaveURL(/\/plan|\/semana/);
});

test('el tour muestra cada módulo y el video carga solo al tocarlo', async ({ page }) => {
  await page.goto('/');
  const tour = page.getByRole('tablist', { name: t.home.tour.label });
  await tour.getByRole('tab', { name: t.home.tour.finanzas.name }).click();
  await expect(page.getByRole('tabpanel').getByRole('heading', { name: t.home.tour.finanzas.title })).toBeVisible();
  await tour.getByRole('tab', { name: t.home.tour.mascotas.name }).click();
  await expect(page.getByRole('tabpanel').getByRole('heading', { name: t.home.tour.mascotas.title })).toBeVisible();

  await expect(page.locator('iframe')).toHaveCount(0);
  await page.getByRole('button', { name: new RegExp(t.home.video.play) }).click();
  const frame = page.locator('iframe[title="' + t.home.video.title + '"]');
  await expect(frame).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/fV6HabpwO2A/);
  expect(await noOverflow(page)).toBe(true);
});
