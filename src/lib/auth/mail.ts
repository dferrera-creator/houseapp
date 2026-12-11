type Tr = (key: string, values?: Record<string, string | number>) => string;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Correo con el código de entrada. */
export function buildLoginMail(code: string, minutes: number, t: Tr) {
  const subject = t('auth.mail.subject');
  const lines = [t('auth.mail.intro'), '', code, '', t('auth.mail.expires', { minutes }), t('auth.mail.ignore')];
  const html = [
    '<div style="font-family:Arial,Helvetica,sans-serif;color:#14201E;background:#F7F9F7;padding:20px;max-width:480px;margin:auto">',
    `<h1 style="font-size:20px;color:#0F4C45;margin:0 0 12px">${esc(subject)}</h1>`,
    `<p>${esc(t('auth.mail.intro'))}</p>`,
    `<p style="font-size:32px;letter-spacing:6px;font-weight:bold;margin:16px 0">${esc(code)}</p>`,
    `<p style="color:#5A6B68">${esc(t('auth.mail.expires', { minutes }))}</p>`,
    `<p style="color:#5A6B68">${esc(t('auth.mail.ignore'))}</p>`,
    '</div>',
  ].join('');
  return { subject, text: lines.join('\n'), html };
}
