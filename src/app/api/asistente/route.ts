import Anthropic from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';
import { buildContext, systemPrompt } from '@/lib/asistente/context';
import { chatRequest } from '@/lib/asistente/messages';
import { getSessionUser } from '@/lib/auth/server';
import { createClient } from '@/lib/db/server';
import { getMyHousehold } from '@/lib/household';
import { allow } from '@/lib/share/ratelimit';

export const dynamic = 'force-dynamic';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

/** Mensajes por persona por minuto. */
const LIMIT = 12;

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'no-session' }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY)
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  if (!allow(`asistente:${user.id}`, LIMIT))
    return NextResponse.json({ error: 'rate-limit' }, { status: 429 });

  const parsed = chatRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'bad-request' }, { status: 400 });

  const { household } = await getMyHousehold();
  // El personal de apoyo solo ve la lista; el asistente no es para esa cuenta.
  if (!household || household.myRole === 'staff')
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  // Señal propia: request.signal puede abortarse al leer el cuerpo y cancelaba la llamada a la API.
  const abort = new AbortController();
  let events: AsyncIterable<Anthropic.MessageStreamEvent>;
  try {
    const context = await buildContext(await createClient(), household);
    // Sin streaming en el cuerpo todavía: si la API rechaza la petición (clave, modelo, saldo) falla aquí y se informa.
    events = await new Anthropic().messages.create(
      {
        model: MODEL,
        max_tokens: 1024,
        system: systemPrompt(context),
        messages: parsed.data.messages,
        stream: true,
      },
      { signal: abort.signal },
    );
  } catch (e) {
    console.error(
      '[asistente] falló la petición',
      e instanceof Error ? `${e.name}: ${e.message}` : e,
    );
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    const error =
      status === 401
        ? 'auth'
        : status === 404
          ? 'model'
          : status === 429 || status === 529
            ? 'busy'
            : 'failed';
    return NextResponse.json({ error }, { status: 502 });
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const ev of events) {
          if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
            controller.enqueue(encoder.encode(ev.delta.text));
          }
        }
        controller.close();
      } catch (e) {
        console.error('[asistente] se cortó la respuesta', e instanceof Error ? e.message : e);
        controller.error(e);
      }
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
