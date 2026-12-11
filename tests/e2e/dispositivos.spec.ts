import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { todayInTz } from '../../src/lib/onboarding/time';
import { newHousehold, t } from './helpers';

/** Teléfonos, tabletas (vertical y horizontal), laptops y pantallas grandes. */
const DEVICES = [
  { name: 'telefono-360', width: 360, height: 740 },
  { name: 'iphone-se', width: 375, height: 667 },
  { name: 'telefono-horizontal', width: 740, height: 360 },
  { name: 'ipad-vertical', width: 820, height: 1180 },
  { name: 'ipad-horizontal', width: 1180, height: 820 },
  { name: 'laptop', width: 1366, height: 768 },
  { name: 'pantalla-grande', width: 1920, height: 1080 },
] as const;

const ROUTES = ['/plan', '/lista', '/calendario', '/finanzas', '/finanzas?vista=movimientos', '/finanzas?vista=pagos', '/tareas', '/mascotas', '/hogar', '/despensa'];

const overflow = (p: Page) =>
  p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('todas las pantallas se adaptan a teléfono, tableta, laptop y pantalla grande', async ({ page }, info) => {
  test.skip(info.project.name !== 'escritorio', 'Cambia el tamaño por su cuenta; basta una corrida.');
  test.setTimeout(180_000);
  const shots = process.env.SHOTS_DIR;
  if (shots) mkdirSync(shots, { recursive: true });

  await newHousehold(page, 'Dispositivos');
  // Datos para que las pantallas no estén vacías.
  await page.goto('/tareas');
  await page.getByRole('button', { name: t.chores.add }).click();
  const d = page.getByRole('dialog', { name: t.chores.addTitle });
  await d.getByLabel(t.chores.fieldTitle).fill('Sacar la basura');
  await d.getByRole('button', { name: t.chores.save }).click();
  await expect(d).toBeHidden();
  await page.goto('/finanzas?vista=pagos');
  await page.getByRole('button', { name: t.finance.add }).click();
  const f = page.getByRole('dialog', { name: t.finance.addTitle });
  await f.getByRole('button', { name: t.finance.catalog.luz }).click();
  await f.getByLabel(t.finance.fieldDay).fill(String(todayInTz(new Date(), 'America/Mexico_City').d));
  await f.getByRole('button', { name: t.finance.save }).click();
  await expect(f).toBeHidden();

  for (const dev of DEVICES) {
    await page.setViewportSize({ width: dev.width, height: dev.height });
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator('h1').first()).toBeVisible();
      expect(await overflow(page), `${dev.name} ${route} desborda horizontalmente`).toBeLessThanOrEqual(0);
      // La navegación principal siempre se alcanza y sus enlaces son tocables.
      const links = page.getByRole('navigation', { name: t.nav.label }).getByRole('link');
      const n = await links.count();
      for (let i = 0; i < n; i++) {
        const box = await links.nth(i).boundingBox();
        expect(box && box.height >= 44 && box.x >= 0 && box.x + box.width <= dev.width, `${dev.name} ${route} enlace ${i}`).toBe(true);
      }
      if (shots && ['/calendario', '/tareas', '/lista', '/finanzas', '/mascotas', '/plan'].includes(route)) {
        await page.screenshot({ path: `${shots}/${dev.name}${route.replace('/', '-')}.png`, fullPage: false });
      }
    }
    // Un diálogo cabe en pantalla incluso en un teléfono horizontal (360 px de alto).
    await page.goto('/finanzas?vista=pagos');
    await page.getByRole('button', { name: t.finance.add }).click();
    const dlg = page.getByRole('dialog', { name: t.finance.addTitle });
    const box = await dlg.boundingBox();
    expect(box && box.y >= 0 && box.y + box.height <= dev.height + 1 && box.x >= 0 && box.x + box.width <= dev.width, `${dev.name} diálogo`).toBe(true);
    await dlg.getByRole('button', { name: t.common.close }).first().click().catch(async () => page.keyboard.press('Escape'));
    await page.keyboard.press('Escape');
  }
});
