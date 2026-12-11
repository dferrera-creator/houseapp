import { expect, test } from '@playwright/test';
import { createHouseholdReady, login, t, uniqueEmail } from './helpers';

test('un administrador crea su hogar, invita a un integrante y este se une', async ({ page, browser }) => {
  const adminEmail = uniqueEmail('ana');
  const casa = `Casa ${Date.now()}`;

  // 1. La administradora entra y crea el hogar.
  await login(page, adminEmail, '/crear-hogar');
  await createHouseholdReady(page, casa, 'Ana');
  await expect(page.getByText(t.household.empty)).toBeVisible();

  // 2. Agrega a Luis (sin cuenta) y crea su enlace de invitación.
  await page.getByRole('textbox', { name: t.household.memberName }).fill('Luis');
  await page.getByRole('button', { name: t.household.addMember }).click();
  await expect(page.getByText(t.household.memberAdded.replace('{name}', 'Luis'))).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`${t.household.invite}: Luis`) }).click();
  const dialog = page.getByRole('dialog', { name: t.invite.title.replace('{name}', 'Luis') });
  await dialog.getByRole('button', { name: t.invite.create }).click();
  const link = await dialog.getByLabel(t.invite.linkLabel).inputValue();
  expect(link).toMatch(/\/invitacion\/[0-9a-f]{64}$/);
  await dialog.getByRole('button', { name: t.common.close }).click();

  // 3. Luis abre el enlace en otro navegador, entra con su correo y se une.
  const luis = await browser.newContext({ baseURL: 'http://localhost:3000', locale: 'es-MX' });
  const luisPage = await luis.newPage();
  await luisPage.goto(new URL(link).pathname);
  await expect(luisPage.getByRole('heading', { level: 1, name: t.invitation.title.replace('{household}', casa) })).toBeVisible();
  await luisPage.getByRole('link', { name: t.invitation.signIn }).click();
  await login(luisPage, uniqueEmail('luis'), new URL(link).pathname);
  await luisPage.getByRole('button', { name: t.invitation.join }).click();
  await expect(luisPage.getByRole('heading', { level: 1, name: casa })).toBeVisible();
  // Integrante: ve a la familia pero no puede agregar ni invitar.
  await expect(luisPage.getByRole('button', { name: t.household.addMember })).toHaveCount(0);

  // 4. El enlace ya no sirve una segunda vez.
  const otra = await browser.newContext({ baseURL: 'http://localhost:3000', locale: 'es-MX' });
  const otraPage = await otra.newPage();
  await otraPage.goto(new URL(link).pathname);
  await expect(otraPage.getByRole('heading', { name: t.invitation.invalidTitle })).toBeVisible();

  // 5. Otro hogar no ve datos de este.
  await login(otraPage, uniqueEmail('otra'), '/crear-hogar');
  await createHouseholdReady(otraPage, 'Casa Aparte', 'Otra');
  await expect(otraPage.getByText('Luis')).toHaveCount(0);
  await expect(otraPage.getByText(casa)).toHaveCount(0);

  await luis.close();
  await otra.close();
});

test('las pantallas privadas mandan a entrar y el código incorrecto explica qué hacer', async ({ page }) => {
  await page.goto('/hogar');
  await expect(page).toHaveURL(/\/entrar\?siguiente=%2Fhogar/);
  await page.getByLabel(t.auth.email).fill(uniqueEmail('x'));
  await page.getByRole('button', { name: t.auth.sendCode }).click();
  await page.getByLabel(t.auth.code).fill('000000');
  await page.getByRole('button', { name: t.auth.confirmCode }).click();
  await expect(page.getByText(t.auth.errors.invalidCode)).toBeVisible();
});

test('no hay desbordamiento horizontal ni a 360 px ni en escritorio', async ({ page }) => {
  for (const path of ['/', '/entrar']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test('el enlace "Ir al contenido" es alcanzable con teclado y lleva al contenido', async ({ page }) => {
  await page.goto('/entrar');
  await expect(page.getByLabel(t.auth.email)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  const skip = page.getByRole('link', { name: t.common.skipToContent });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#contenido$/);
});
