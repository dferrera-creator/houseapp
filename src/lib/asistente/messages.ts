import { z } from 'zod';

export const MAX_MESSAGES = 20;
export const MAX_CHARS = 2000;

/** Cuerpo que acepta /api/asistente: la conversación, que siempre termina con un mensaje de la persona. */
export const chatRequest = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(MAX_CHARS),
      }),
    )
    .min(1)
    .max(MAX_MESSAGES)
    .refine((m) => m.at(-1)?.role === 'user', 'El último mensaje debe ser de la persona.'),
});
export type ChatMessage = z.infer<typeof chatRequest>['messages'][number];

/** Recorta el historial que guarda el navegador al tope que acepta el servidor. */
export function trimHistory(messages: ChatMessage[]): ChatMessage[] {
  let out = messages.slice(-MAX_MESSAGES);
  while (out.length && out[0]?.role !== 'user') out = out.slice(1);
  return out;
}
