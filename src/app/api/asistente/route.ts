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

  const context = await buildContext(await createClient(), household);
  const client = new Anthropic();
  const stream = client.messages.stream(
    {
      model: MODEL,
      max_tokens: 1024,
      system: systemPrompt(context),
      messages: parsed.data.messages,
    },
    { signal: request.signal },
  );

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      stream.on('text', (text) => controller.enqueue(encoder.encode(text)));
      stream.on('error', () => controller.error(new Error('stream-failed')));
      stream.on('end', () => controller.close());
    },
    cancel() {
      stream.abort();
    },
  });
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
