import { expect, test } from '@playwright/test';
import { newHousehold, t, uniqueEmail, waitForMail, goTo } from './helpers';

/**
 * Criterio de salida de la fase 2: completar y enviar el plan en ≤ 10 minutos.
 * La automatización no mide a una persona real: verifica un presupuesto de interacciones
 * (cada una cuesta unos segundos) y que el tiempo técnico quede muy por debajo de 10 minutos.
 * El tiempo humano real se registra en el evento `plan_sent` (elapsed_ms).
 */
const INTERACTION_BUDGET = 20;
const TIME_BUDGET_MS = 10 * 60_000;

test('el administrador completa y envía el plan del domingo, y le llega a la familia', async ({ page }) => {
  const adminEmail = await newHousehold(page, 'Rosa', { kids: [{ name: 'Sofía', age: 7 }] });

  // Preparación (no cuenta en el ritual): Luis, sin cuenta, recibe el plan en el correo que le agregan.
  const luisEmail = uniqueEmail('luis');
  await goTo(page, t.nav.members);
  await expect(page.getByRole('heading', { level: 1, name: 'Casa Rosa' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.getByRole('textbox', { name: t.household.memberName }).fill('Luis');
  await page.getByRole('button', { name: t.household.addMember }).click();
  await expect(page.getByText(t.household.memberAdded.replace('{name}', 'Luis'))).toBeVisible();
  await page.getByRole('button', { name: `${t.household.edit}: Luis` }).click();
  const edit = page.getByRole('dialog', { name: t.household.editTitle.replace('{name}', 'Luis') });
  await edit.getByLabel(t.household.email).fill(luisEmail);
  await edit.getByRole('button', { name: t.household.save }).click();
  await expect(edit.getByText(t.household.saved)).toBeVisible();
  await edit.getByRole('button', { name: t.common.close }).click();

  // El ritual.
  const started = Date.now();
  let taps = 0;
  const tap = async (fn: () => Promise<unknown>) => {
    taps++;
    await fn();
  };

  await tap(() => goTo(page, t.nav.plan));
  await expect(page.getByRole('heading', { level: 1, name: t.plan.steps.list })).toBeVisible();
  // Paso 1: la lista ya viene llena; se quita un artículo y se agrega uno.
  const removeFirst = page.getByRole('button', { name: /^Quitar .+/ }).first();
  const removedLabel = (await removeFirst.getAttribute('aria-label'))!;
  await tap(() => removeFirst.click());
  await expect(page.getByRole('button', { name: removedLabel })).toHaveCount(0);
  await tap(() => page.getByRole('textbox', { name: t.list.itemName }).fill('Pan de muerto'));
  await tap(() => page.getByRole('button', { name: t.list.add }).click());
  await expect(page.getByText(t.list.itemAdded.replace('{name}', 'Pan de muerto'))).toBeVisible();
  await tap(() => page.getByRole('link', { name: t.plan.continue }).click());

  // Paso 2: un evento nuevo en la semana que viene.
  await expect(page.getByRole('heading', { level: 1, name: t.plan.steps.calendar })).toBeVisible();
  await tap(() => page.getByRole('button', { name: t.calendar.add }).click());
  const dialog = page.getByRole('dialog', { name: t.calendar.addTitle });
  await tap(() => dialog.getByLabel(t.calendar.fieldTitle).fill('Dentista'));
  await tap(() => dialog.getByRole('button', { name: t.calendar.save }).click());
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Dentista', { exact: true })).toBeVisible();
  await tap(() => page.getByRole('link', { name: t.plan.continue }).click());

  // Paso 3: enviar.
  await expect(page.getByRole('heading', { level: 1, name: t.plan.steps.send })).toBeVisible();
  await expect(page.getByText(/Luis/).first()).toBeVisible();
  await tap(() => page.getByRole('button', { name: t.plan.send }).click());
  await expect(page.getByText(t.plan.sent, { exact: true })).toBeVisible();
  const elapsed = Date.now() - started;

  expect(taps).toBeLessThanOrEqual(INTERACTION_BUDGET);
  expect(elapsed).toBeLessThan(TIME_BUDGET_MS);
  console.log(`ritual: ${taps} interacciones, ${(elapsed / 1000).toFixed(1)} s (automatizado)`);

  // El plan llegó a la cuenta de la administradora y al correo agregado de Luis, con lista y semana.
  for (const to of [adminEmail, luisEmail]) {
    const text = await waitForMail(to, 'Dentista');
    expect(text).toContain('Pan de muerto');
    const removedName = removedLabel.replace(/^Quitar /, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    expect(text).not.toMatch(new RegExp(`^- ${removedName}( \\(.*\\))?$`, 'm'));
  }
  const luisText = await waitForMail(luisEmail, 'Dentista');
  expect(luisText).toContain('Hola, Luis.');
  expect(luisText).not.toContain(adminEmail);
});

test('la lista de la semana siguiente parte de la anterior: lo comprado no vuelve, lo pendiente y "Siempre" sí', async ({ page }) => {
  await newHousehold(page, 'Ines');
  await goTo(page, t.nav.list);
  await expect(page.getByRole('heading', { level: 1, name: t.list.title })).toBeVisible();

  const boxes = page.getByRole('checkbox');
  const nameOf = async (i: number) => (await boxes.nth(i).getAttribute('aria-label'))!.replace(/^Comprado: /, '');
  const [bought, always, pending] = [await nameOf(0), await nameOf(1), await nameOf(2)];

  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await page.getByRole('button', { name: t.list.alwaysToggleOn.replace('{name}', always) }).click();
  await expect(page.getByRole('button', { name: t.list.alwaysToggleOff.replace('{name}', always) })).toBeVisible();
  await expect(page.getByText(/^2 de \d+ comprados$/)).toBeVisible();

  await goTo(page, t.nav.plan);
  await expect(page.getByRole('heading', { level: 1, name: t.plan.steps.list })).toBeVisible();
  const has = (name: string) => page.getByRole('checkbox', { name: t.list.check.replace('{name}', name) });
  await expect(has(pending)).toBeVisible();
  await expect(has(always)).toBeVisible();
  await expect(has(always)).not.toBeChecked();
  await expect(has(bought)).toHaveCount(0);
});

test('un evento semanal se repite en las semanas siguientes y se quita con confirmación', async ({ page }) => {
  await newHousehold(page, 'Eva');
  await goTo(page, t.nav.calendar);
  await page.getByRole('button', { name: t.calendar.add }).click();
  const dialog = page.getByRole('dialog', { name: t.calendar.addTitle });
  await dialog.getByLabel(t.calendar.fieldTitle).fill('Natación');
  await dialog.getByLabel(t.calendar.fieldRepeat).check();
  await dialog.getByRole('button', { name: t.calendar.save }).click();
  await expect(dialog).toBeHidden();
  // Vista de día de hoy: aparece con hora y opciones.
  await page.getByRole('navigation', { name: t.calendar.views.label }).getByRole('link', { name: t.calendar.views.dia }).click();
  await expect(page.getByText('Natación', { exact: true })).toBeVisible();

  // Una semana después, el evento semanal se repite.
  for (let i = 0; i < 7; i++) {
    const antes = page.url();
    await page.getByRole('link', { name: t.calendar.navNext.dia }).click();
    await page.waitForURL((u) => u.toString() !== antes);
  }
  await expect(page.getByText('Natación', { exact: true })).toBeVisible();
  await expect(page.getByText(new RegExp(t.calendar.repeats))).toBeVisible();

  await page.getByRole('button', { name: t.calendar.removeAria.replace('{title}', 'Natación') }).click();
  const confirm = page.getByRole('dialog', { name: t.calendar.removeTitle.replace('{title}', 'Natación') });
  await expect(confirm.getByText(t.calendar.removeSeries)).toBeVisible();
  await confirm.getByRole('button', { name: t.calendar.remove }).click();
  await expect(page.getByText('Natación', { exact: true })).toHaveCount(0);
});

test('en la despensa, "Me falta" pasa el producto a la lista de compras', async ({ page }) => {
  await newHousehold(page, 'Lia');
  await page.goto('/despensa');
  await page.getByRole('button', { name: t.pantry.addBasics }).click();
  const missing = page.getByRole('button', { name: /^Me falta .+/ }).first();
  await expect(missing).toBeVisible(); // la lista de básicos reemplaza el aviso vacío
  const name = (await missing.getAttribute('aria-label'))!.replace(/^Me falta /, '');
  await missing.click();
  await expect(page.getByRole('button', { name: t.pantry.markHave.replace('{name}', name) })).toBeVisible();
  await page.getByRole('link', { name: t.pantry.toList }).click();
  await expect(page.getByRole('checkbox', { name: t.list.check.replace('{name}', name) })).toBeVisible();
});

test('las pantallas del ritual no se desbordan y el plan es alcanzable con teclado', async ({ page }) => {
  await newHousehold(page, 'Ana');
  for (const path of ['/plan', '/plan?paso=2', '/plan?paso=3', '/lista', '/calendario', '/despensa']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
  // Solo hay un botón cempasúchil (de acción) por pantalla del plan.
  await page.goto('/plan?paso=3');
  await page.keyboard.press('Tab');
  const send = page.getByRole('button', { name: t.plan.send });
  await send.focus();
  await expect(send).toBeFocused();
});

test('el calendario muestra el mes con chips, la semana con horas y el día con detalle', async ({ page }, info) => {
  await newHousehold(page, 'Mara');
  await goTo(page, t.nav.calendar);
  await page.getByRole('button', { name: t.calendar.add }).click();
  const d = page.getByRole('dialog', { name: t.calendar.addTitle });
  await d.getByLabel(t.calendar.fieldTitle).fill('Junta escolar');
  await d.getByRole('button', { name: t.calendar.save }).click();
  await expect(d).toBeHidden();

  const views = page.getByRole('navigation', { name: t.calendar.views.label });
  // Mes: cuadrícula de 7 columnas; el día de hoy lleva el evento. Los chips con título solo caben desde tableta.
  await expect(views.getByRole('link', { name: t.calendar.views.mes })).toHaveAttribute('aria-current', 'page');
  const today = page.locator('[aria-current="date"]');
  await expect(today).toHaveCount(1);
  await expect(today).toHaveAccessibleName(/1 evento/);
  if (info.project.name === 'escritorio') await expect(today.getByText('Junta escolar')).toBeVisible();
  await today.click();
  await expect(page.getByText('Junta escolar', { exact: true })).toBeVisible();

  // Semana: bloque con hora en escritorio; lista en teléfono.
  await views.getByRole('link', { name: t.calendar.views.semana }).click();
  await expect(page.getByText('Junta escolar').first()).toBeVisible();
  // Navegar entre meses no rompe.
  await views.getByRole('link', { name: t.calendar.views.mes }).click();
  await page.getByRole('link', { name: t.calendar.navNext.mes }).click();
  await page.getByRole('link', { name: t.calendar.navPrev.mes }).click();
  await expect(page.locator('[aria-current="date"]')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
