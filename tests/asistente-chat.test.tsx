import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Chat } from '@/components/asistente/Chat';

vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign((key: string) => key, { has: () => false }),
}));

function streamOf(text: string) {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, body: streamOf('Te falta leche y huevo.') })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  // @ts-expect-error: se restaura el entorno de jsdom, que no trae scrollIntoView
  delete Element.prototype.scrollIntoView;
});

describe('Chat del asistente', () => {
  it('muestra la respuesta sin romper la pantalla', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(<Chat />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'suggestions.one' }));
    await waitFor(() => expect(screen.getByText(/Te falta leche y huevo/)).toBeInTheDocument());
  });

  // React llama al valor que devuelve un efecto cuando se limpia. Si scrollIntoView devuelve algo
  // (una promesa, por ejemplo, según el navegador o una extensión), el efecto no debe devolverlo.
  it('no se rompe si scrollIntoView devuelve un valor', async () => {
    Element.prototype.scrollIntoView = vi.fn(() => Promise.resolve()) as never;
    render(<Chat />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'suggestions.one' }));
    await waitFor(() => expect(screen.getByText(/Te falta leche y huevo/)).toBeInTheDocument());
  });
});
