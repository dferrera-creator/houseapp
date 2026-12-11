import { expect, test } from '@playwright/test';
import { login, t, uniqueEmail } from './helpers';

/**
 * Criterio de salida de la fase 1: una persona nueva llega a una semana armada en menos de 3 minutos.
 * La automatización no mide a una persona real, así que verificamos dos cosas medibles:
 *  - un presupuesto de interacciones (cada una cuesta unos segundos a una persona), y
 *  - que el trayecto completo, desde el código de acceso hasta ver la semana, sea mucho menor a 3 min.
 */
const INTERACTION_BUDGET = 25;
const TIME_BUDGET_MS = 180_000;

test('una persona nueva llega a su primera semana armada y la edita', async ({ page }) => {
  const started = Date.now();
  let interactions = 0;
  const tap = async (fn: () => Promise<unknown>) => {
    interactions++;
    await fn();
  };

  await login(page, uniqueEmail('rosa'), '/crear-hogar');
  await expect(page).toHaveURL(/\/crear-hogar/);
  await tap(() => page.getByLabel(t.createHousehold.householdName).fill('Casa Pérez'));
  await tap(() => page.getByLabel(t.createHousehold.yourName).fill('Rosa'));
  await tap(() => page.getByRole('button', { name: t.createHousehold.submit }).click());

  // Pregunta 1: cuántas personas (tres: Rosa y dos niños).
  await expect(page).toHaveURL(/\/bienvenida/);
  await expect(page.getByRole('heading', { level: 1, name: t.onboarding.size.title })).toBeVisible();
  await tap(() => page.getByRole('button', { name: t.onboarding.size.more }).click());
  await tap(() => page.getByRole('button', { name: t.onboarding.size.more }).click());
  await tap(() => page.getByRole('button', { name: t.onboarding.next }).click());

  // Pregunta 2: niños con nombre y edad.
  await expect(page.getByRole('heading', { level: 1, name: t.onboarding.kids.title })).toBeVisible();
  const kids = [
    { name: 'Sofía', age: 7 },
    { name: 'Mateo', age: 2 },
  ];
  for (const [i, k] of kids.entries()) {
    await tap(() => page.getByRole('button', { name: t.onboarding.kids.add }).click());
    const row = page.getByRole('group', { name: t.onboarding.kids.rowLabel.replace('{n}', String(i + 1)) });
    await tap(() => row.getByLabel(t.onboarding.kids.name).fill(k.name));
    await tap(() => row.getByLabel(t.onboarding.kids.age).selectOption(String(k.age)));
  }
  await tap(() => page.getByRole('button', { name: t.onboarding.next }).click());

  // Pregunta 3: dónde compran. Pregunta 4: día de planeación (domingo ya viene elegido).
  await expect(page.getByRole('heading', { level: 1, name: t.onboarding.shop.title })).toBeVisible();
  await tap(() => page.getByRole('radio', { name: new RegExp(t.onboarding.shop.ambos) }).check());
  await tap(() => page.getByRole('button', { name: t.onboarding.next }).click());
  await expect(page.getByRole('heading', { level: 1, name: t.onboarding.day.title })).toBeVisible();
  await tap(() => page.getByRole('button', { name: t.onboarding.finish }).click());

  // Semana armada: lista, eventos y los niños como integrantes con color.
  await expect(page.getByRole('heading', { level: 1, name: t.week.title })).toBeVisible();
  const elapsed = Date.now() - started;
  expect(interactions).toBeLessThanOrEqual(INTERACTION_BUDGET);
  expect(elapsed).toBeLessThan(TIME_BUDGET_MS);
  console.log(`onboarding: ${interactions} interacciones, ${(elapsed / 1000).toFixed(1)} s (automatizado)`);

  await expect(page.getByRole('heading', { name: t.stores.tianguis })).toBeVisible();
  await expect(page.getByRole('heading', { name: t.stores.super })).toBeVisible();
  await expect(page.getByText(t.events.school.replace('{name}', 'Sofía')).first()).toBeVisible();
  await expect(page.getByText(t.events.school.replace('{name}', 'Mateo'))).toHaveCount(0); // 2 años: aún no va a la escuela
  await expect(page.getByText('Sofía', { exact: true })).toBeVisible();

  // Edición ligera: quitar un artículo.
  const lista = page.getByRole('region', { name: t.week.listTitle });
  const firstRemove = lista.getByRole('button', { name: /^Quitar .+/ }).first();
  const removeLabel = (await firstRemove.getAttribute('aria-label'))!;
  const itemName = removeLabel.replace(/^Quitar /, '');
  await firstRemove.click();
  await expect(lista.getByRole('button', { name: removeLabel })).toHaveCount(0);
  expect(itemName.length).toBeGreaterThan(0);

  // Agregar un artículo propio.
  await lista.getByRole('textbox', { name: t.week.itemName }).fill('Pan de muerto');
  await lista.getByRole('textbox', { name: t.week.itemQuantity }).fill('6 piezas');
  await lista.getByRole('combobox', { name: t.week.itemStore }).selectOption('tianguis');
  await lista.getByRole('button', { name: t.week.addItem }).click();
  await expect(lista.getByText(t.week.itemAdded.replace('{name}', 'Pan de muerto'))).toBeVisible();
  await expect(lista.getByRole('button', { name: t.week.removeItem.replace('{name}', 'Pan de muerto') })).toBeVisible();

  // Mover el plan de la semana a otro día y hora.
  const planTitle = t.events.plan;
  await page.getByRole('button', { name: t.week.moveTitle.replace('{title}', planTitle) }).click();
  const dialog = page.getByRole('dialog', { name: t.week.moveTitle.replace('{title}', planTitle) });
  await dialog.getByLabel(t.week.moveTime).fill('19:30');
  await dialog.getByRole('button', { name: t.week.moveSave }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/7:30/).first()).toBeVisible();

  // Quitar un evento.
  const rmEvent = page.getByRole('button', { name: t.week.removeEvent.replace('{title}', t.events.mandadoSuper) });
  if (await rmEvent.count()) {
    await rmEvent.first().click();
    await expect(rmEvent).toHaveCount(0);
  }

  // Integrantes: editar la edad de Mateo y quitar a Sofía con confirmación.
  await page.getByRole('button', { name: `${t.household.edit}: Mateo` }).click();
  const editDialog = page.getByRole('dialog', { name: t.household.editTitle.replace('{name}', 'Mateo') });
  await editDialog.getByLabel(t.household.memberName).fill('Mateo Jr');
  await editDialog.getByRole('button', { name: t.household.save }).click();
  await expect(editDialog.getByText(t.household.saved)).toBeVisible();
  await editDialog.getByRole('button', { name: t.common.close }).click();
  await expect(page.getByText('Mateo Jr', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: `${t.household.remove}: Sofía` }).click();
  const rmDialog = page.getByRole('dialog', { name: t.household.removeConfirmTitle.replace('{name}', 'Sofía') });
  await rmDialog.getByRole('button', { name: t.household.remove }).click();
  await expect(page.getByText('Sofía', { exact: true })).toHaveCount(0);
  // Sus eventos de escuela se quedan, sin dueño.
  await expect(page.getByText(t.events.school.replace('{name}', 'Sofía')).first()).toBeVisible();
});

test('sin sesión, /semana y /bienvenida mandan a entrar; quien ya terminó no repite las preguntas', async ({ page }) => {
  for (const path of ['/semana', '/bienvenida']) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/entrar\\?siguiente=${encodeURIComponent(path).replace('%', '%')}`));
  }
  await login(page, uniqueEmail('luz'), '/crear-hogar');
  await page.getByLabel(t.createHousehold.householdName).fill('Casa Luz');
  await page.getByLabel(t.createHousehold.yourName).fill('Luz');
  await page.getByRole('button', { name: t.createHousehold.submit }).click();
  await page.getByRole('button', { name: t.onboarding.next }).click();
  await page.getByRole('button', { name: t.onboarding.next }).click();
  await page.getByRole('button', { name: t.onboarding.next }).click();
  await page.getByRole('button', { name: t.onboarding.finish }).click();
  await expect(page.getByRole('heading', { level: 1, name: t.week.title })).toBeVisible();
  await page.goto('/bienvenida');
  await expect(page).toHaveURL(/\/semana/);
});

test('la semana no se desborda a 360 px', async ({ page }) => {
  await login(page, uniqueEmail('ines'), '/crear-hogar');
  await page.getByLabel(t.createHousehold.householdName).fill('Casa Inés');
  await page.getByLabel(t.createHousehold.yourName).fill('Inés');
  await page.getByRole('button', { name: t.createHousehold.submit }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: t.onboarding.next }).click();
  await page.getByRole('button', { name: t.onboarding.finish }).click();
  await expect(page.getByRole('heading', { level: 1, name: t.week.title })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
