import nodemailer from 'nodemailer';

export type Mail = { to: string; subject: string; text: string; html: string };

/** Servidor de correo (SMTP). En desarrollo y pruebas apunta a Mailpit; en producción, al proveedor. */
function config() {
  const url = process.env.SMTP_URL;
  if (!url) return null;
  return { url, from: process.env.MAIL_FROM ?? 'Casa en orden <plan@localhost>' };
}

/** Manda cada correo por separado; devuelve a quién llegó y a quién no. */
export async function sendMails(messages: Mail[]): Promise<{ sent: string[]; failed: string[] }> {
  const cfg = config();
  if (!cfg) return { sent: [], failed: messages.map((m) => m.to) };
  const transport = nodemailer.createTransport(cfg.url);
  const results = await Promise.allSettled(messages.map((m) => transport.sendMail({ from: cfg.from, ...m })));
  transport.close();
  const sent: string[] = [];
  const failed: string[] = [];
  results.forEach((r, i) => (r.status === 'fulfilled' ? sent : failed).push(messages[i]!.to));
  return { sent, failed };
}
