import { z } from 'zod';

const schema = z.object({
  NEXT_PUBLIC_APP_URL: z.url(),
});

/** Variables públicas validadas al primer uso; falla con un mensaje claro si falta alguna. */
export function env() {
  const parsed = schema.safeParse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Faltan o son inválidas estas variables de entorno: ${missing}. Revisa .env.example.`);
  }
  return parsed.data;
}
