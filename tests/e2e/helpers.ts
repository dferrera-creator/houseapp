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
  await expect(page.getByRole('heading', { level: 1, name: householdName })).toBeVisible();
}
