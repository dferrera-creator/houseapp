import { describe, expect, it } from 'vitest';
import { chatRequest, MAX_MESSAGES, trimHistory } from '@/lib/asistente/messages';
import { systemPrompt } from '@/lib/asistente/context';

describe('asistente', () => {
  it('acepta una conversación que termina con la persona', () => {
    expect(chatRequest.safeParse({ messages: [{ role: 'user', content: 'hola' }] }).success).toBe(
      true,
    );
  });
  it('rechaza vacío, rol inválido, último mensaje del asistente y mensajes largos', () => {
    expect(chatRequest.safeParse({ messages: [] }).success).toBe(false);
    expect(chatRequest.safeParse({ messages: [{ role: 'system', content: 'x' }] }).success).toBe(
      false,
    );
    expect(chatRequest.safeParse({ messages: [{ role: 'assistant', content: 'x' }] }).success).toBe(
      false,
    );
    expect(
      chatRequest.safeParse({ messages: [{ role: 'user', content: 'a'.repeat(2001) }] }).success,
    ).toBe(false);
  });
  it('recorta el historial y siempre empieza con la persona', () => {
    const many = Array.from({ length: 31 }, (_, i) => ({
      role: i % 2 ? ('assistant' as const) : ('user' as const),
      content: String(i),
    }));
    const out = trimHistory(many);
    expect(out.length).toBeLessThanOrEqual(MAX_MESSAGES);
    expect(out[0]?.role).toBe('user');
  });
  it('el prompt incluye los datos y dice que solo consulta', () => {
    const p = systemPrompt('Hogar: Casa Prueba');
    expect(p).toContain('Hogar: Casa Prueba');
    expect(p).toContain('solo puedes consultar');
  });
});
