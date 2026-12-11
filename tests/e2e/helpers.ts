import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const es = JSON.parse(readFileSync(new URL('../../messages/es-MX.json', import.meta.url), 'utf8')) as typeof import('../../messages/es-MX.json');

/** Correos de Supabase local (Mailpit). */
const MAIL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';

export const t = es;

export const uniqueEmail = (name: string) =>
  `${name}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@example.com`;

export async function latestCode(email: string): Promise<string> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const list = await (await fetch(`${MAIL}/api/v1/messages`)).json();
    const msg = (list.messages ?? []).find((m: { To: { Address: string }[] }) =>
      m.To.some((x) => x.Address.toLowerCase() === email.toLowerCase()),
    );
    if (msg) {
      const full = await (await fetch(`${MAIL}/api/v1/message/${msg.ID}`)).json();
      const code = /\b(\d{6})\b/.exec(full.Text ?? '')?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`No llegó el código a ${email}`);
}

export async function login(page: Page, email: string, siguiente?: string) {
  await page.goto(siguiente ? `/entrar?siguiente=${encodeURIComponent(siguiente)}` : '/entrar');
  await page.getByLabel(t.auth.email).fill(email);
  await page.getByRole('button', { name: t.auth.sendCode }).click();
  await expect(page.getByText(t.auth.codeSentTitle)).toBeVisible();
  await page.getByLabel(t.auth.code).fill(await latestCode(email));
  await page.getByRole('button', { name: t.auth.confirmCode }).click();
}

export async function createHousehold(page: Page, householdName: string, yourName: string) {
  await expect(page).toHaveURL(/\/crear-hogar/);
  await page.getByLabel(t.createHousehold.householdName).fill(householdName);
  await page.getByLabel(t.createHousehold.yourName).fill(yourName);
  await page.getByRole('button', { name: t.createHousehold.submit }).click();
  // Un hogar nuevo pasa primero por las cuatro preguntas de bienvenida.
  await expect(page).toHaveURL(/\/bienvenida/);
}

/** Contesta las cuatro preguntas con respuestas simples y llega a la semana armada. */
export async function answerOnboarding(page: Page, opts: { kids?: { name: string; age: number }[]; shop?: 'tianguis' | 'super' | 'ambos' } = {}) {
  const kids = opts.kids ?? [];
  await expect(page.getByRole('heading', { level: 1, name: t.onboarding.size.title })).toBeVisible();
  for (let i = 0; i < kids.length + 1; i++) await page.getByRole('button', { name: t.onboarding.size.more }).click();
  await page.getByRole('button', { name: t.onboarding.next }).click();

  await expect(page.getByRole('heading', { level: 1, name: t.onboarding.kids.title })).toBeVisible();
  for (const [i, k] of kids.entries()) {
    await page.getByRole('button', { name: t.onboarding.kids.add }).click();
    const row = page.getByRole('group', { name: t.onboarding.kids.rowLabel.replace('{n}', String(i + 1)) });
    await row.getByLabel(t.onboarding.kids.name).fill(k.name);
    await row.getByLabel(t.onboarding.kids.age).selectOption(String(k.age));
  }
  await page.getByRole('button', { name: t.onboarding.next }).click();

  await expect(page.getByRole('heading', { level: 1, name: t.onboarding.shop.title })).toBeVisible();
  await page.getByRole('radio', { name: new RegExp(t.onboarding.shop[opts.shop ?? 'ambos']) }).check();
  await page.getByRole('button', { name: t.onboarding.next }).click();

  await expect(page.getByRole('heading', { level: 1, name: t.onboarding.day.title })).toBeVisible();
  await page.getByRole('button', { name: t.onboarding.finish }).click();
  await expect(page.getByRole('heading', { level: 1, name: t.week.title })).toBeVisible();
}

/** Crea el hogar, contesta el onboarding y va a la pantalla de integrantes. */
export async function createHouseholdReady(page: Page, householdName: string, yourName: string) {
  await createHousehold(page, householdName, yourName);
  await answerOnboarding(page);
  await goTo(page, t.nav.members);
  await expect(page.getByRole('heading', { level: 1, name: householdName })).toBeVisible();
}

/** Espera un correo a `email` cuyo texto contenga `needle`; devuelve el texto. */
export async function waitForMail(email: string, needle: string): Promise<string> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    const list = await (await fetch(`${MAIL}/api/v1/messages`)).json();
    const matches = (list.messages ?? []).filter((m: { To: { Address: string }[] }) =>
      m.To.some((x) => x.Address.toLowerCase() === email.toLowerCase()),
    );
    for (const msg of matches) {
      const full = await (await fetch(`${MAIL}/api/v1/message/${msg.ID}`)).json();
      if ((full.Text ?? '').includes(needle)) return full.Text as string;
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`No llegó a ${email} un correo con "${needle}"`);
}

/** Entra, crea el hogar y contesta el onboarding. Termina en la pantalla "Tu primera semana". */
export async function newHousehold(page: Page, who: string, opts: Parameters<typeof answerOnboarding>[1] = {}) {
  const email = uniqueEmail(who.toLowerCase());
  await login(page, email, '/crear-hogar');
  await createHousehold(page, `Casa ${who}`, who);
  await answerOnboarding(page, opts);
  return email;
}

/** Va a un destino del menú: en móvil algunos viven dentro de "Más". */
export async function goTo(page: Page, name: string) {
  const nav = page.getByRole('navigation', { name: t.nav.label });
  const link = nav.getByRole('link', { name, exact: true });
  if ((await link.count()) === 0) await nav.getByText(t.nav.more, { exact: true }).click();
  await link.click();
}
