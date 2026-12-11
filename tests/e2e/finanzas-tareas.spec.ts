import { expect, test, type Page } from '@playwright/test';
import { addDays, todayInTz, weekday, ymdToString } from '../../src/lib/onboarding/time';
import { newHousehold, t, waitForMail, goTo } from './helpers';

const noOverflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const today = () => todayInTz(new Date(), 'America/Mexico_City');

test('finanzas: agregar un pago, marcarlo, editarlo y quitarlo, sin desbordar', async ({ page }) => {
  await newHousehold(page, 'Elena');
  await goTo(page, t.nav.finance);
  await expect(page.getByRole('heading', { level: 1, name: t.finance.title })).toBeVisible();
  await page.getByRole('navigation', { name: t.finance.tabs.label }).getByRole('link', { name: t.finance.tabs.bills }).click();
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
  await goTo(page, t.nav.chores);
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
  await goTo(page, t.nav.plan);
  await page.getByRole('link', { name: t.plan.continue }).click();
  await page.getByRole('link', { name: t.plan.continue }).click();
  await page.getByRole('button', { name: t.plan.send }).click();
  await expect(page.getByText(t.plan.sent, { exact: true })).toBeVisible();
  expect(await waitForMail(email, 'Sacar la basura')).toContain('Sacar la basura');

  await goTo(page, t.nav.chores);
  await page.getByRole('button', { name: t.chores.challenge.close }).click();
  await page.getByRole('dialog').getByRole('button', { name: t.chores.challenge.close }).click();
  await expect(page.getByText(t.chores.challenge.none)).toBeVisible();
});

test('finanzas: ingresos en verde, gastos en rojo, saldo y presupuesto', async ({ page }) => {
  await newHousehold(page, 'Lucia');
  await goTo(page, t.nav.finance);
  const tabs = page.getByRole('navigation', { name: t.finance.tabs.label });
  await expect(page.getByTestId('saldo')).toHaveText('$0');

  const add = async (kind: 'income' | 'expense', amount: string, category: string, note: string) => {
    await page.getByRole('button', { name: t.finance.addMove }).click();
    const d = page.getByRole('dialog', { name: t.finance.addMoveTitle });
    await d.getByLabel(t.finance.moveKind[kind]).check({ force: true });
    await d.getByLabel(t.finance.moveFields.amount).fill(amount);
    await d.getByLabel(t.finance.moveFields.category).selectOption({ label: category });
    await d.getByLabel(t.finance.moveFields.note).fill(note);
    await d.getByRole('button', { name: t.finance.moveSave }).click();
    await expect(d).toBeHidden();
  };
  await add('income', '5000', t.finance.categories.salario, 'Quincena');
  await add('expense', '1200', t.finance.categories.despensa, 'Súper');
  await add('expense', '300.50', t.finance.categories.ocio, 'Cine');

  await expect(page.getByTestId('total-ingresos')).toHaveText('+$5,000');
  await expect(page.getByTestId('total-gastos')).toHaveText('−$1,500.50');
  await expect(page.getByTestId('saldo')).toHaveText('+$3,499.50');
  await expect(page.getByTestId('total-ingresos')).toHaveClass(/text-nopal-texto/);
  await expect(page.getByTestId('total-gastos')).toHaveClass(/text-jamaica-texto/);
  await expect(page.getByRole('img', { name: /Gráfica de gastos/ })).toBeVisible();
  expect(await noOverflow(page)).toBe(true);

  // Presupuesto: límite menor al gasto → aviso de excedido.
  await page.getByRole('button', { name: t.finance.budget.set }).click();
  const b = page.getByRole('dialog', { name: t.finance.budget.title });
  await b.getByLabel(t.finance.moveFields.category).selectOption({ label: t.finance.categories.despensa });
  await b.getByLabel(t.finance.budget.field).fill('1000');
  await b.getByRole('button', { name: t.finance.budget.save }).click();
  await expect(b).toBeHidden();
  await expect(page.getByText(t.finance.budget.over.replace('{amount}', '$200'))).toBeVisible();

  // Movimientos: lista con signo, edición y borrado.
  await tabs.getByRole('link', { name: t.finance.tabs.moves }).click();
  await expect(page.getByText('Cine')).toBeVisible();
  await page.getByRole('button', { name: /Quitar Ocio/ }).click();
  await page.getByRole('dialog', { name: t.finance.moveRemoveTitle }).getByRole('button', { name: t.finance.remove }).click();
  await expect(page.getByText('Cine')).toHaveCount(0);
  await tabs.getByRole('link', { name: t.finance.tabs.summary }).click();
  await expect(page.getByTestId('total-gastos')).toHaveText('−$1,200');

  // Validación: monto inválido.
  await page.getByRole('button', { name: t.finance.addMove }).click();
  const bad = page.getByRole('dialog', { name: t.finance.addMoveTitle });
  await bad.getByLabel(t.finance.moveFields.amount).fill('mucho');
  await bad.getByRole('button', { name: t.finance.moveSave }).click();
  await expect(bad.getByText(t.finance.errors.amount)).toBeVisible();
});
