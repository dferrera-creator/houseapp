'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Button, TextField } from '@/components/ui';
import { MAX_CHARS, trimHistory, type ChatMessage } from '@/lib/asistente/messages';

const STORAGE_KEY = 'asistente-chat';

const listeners = new Set<() => void>();
const EMPTY = '[]';

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
function snapshot() {
  return sessionStorage.getItem(STORAGE_KEY) ?? EMPTY;
}
function save(messages: ChatMessage[]) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  listeners.forEach((l) => l());
}
function parse(raw: string): ChatMessage[] {
  try {
    return trimHistory(JSON.parse(raw) as ChatMessage[]);
  } catch {
    return [];
  }
}

/** Conversación con el asistente. La misma en la sección y en el chatbot flotante; el historial vive en la pestaña. */
export function Chat({ compact = false }: { compact?: boolean }) {
  const t = useTranslations('assistant');
  // El historial vive en la pestaña (sessionStorage) y se comparte entre la sección y el chatbot flotante.
  const raw = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const messages = useMemo(() => parse(raw), [raw]);
  const setMessages = save;
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Sin devolver nada: React llama al valor que devuelve un efecto al limpiarlo, y algunos
    // navegadores o extensiones hacen que scrollIntoView devuelva algo que no es una función.
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [messages]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const history = trimHistory([...messages, { role: 'user' as const, content }]);
    setMessages([...history, { role: 'assistant', content: '' }]);
    setDraft('');
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/asistente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
      });
      if (!res.ok || !res.body) {
        const code = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(code.error ?? 'failed');
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let answer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMessages([...history, { role: 'assistant', content: answer }]);
      }
      if (!answer.trim()) throw new Error('empty');
    } catch (e) {
      const code = e instanceof Error ? e.message : 'failed';
      setError(t.has(`errors.${code}`) ? t(`errors.${code}`) : t('errors.failed'));
      setMessages(history);
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    setMessages([]);
    setError(null);
  }

  return (
    <div className={`flex flex-col ${compact ? 'h-full' : 'min-h-[60vh]'}`}>
      <div
        role="log"
        aria-live="polite"
        aria-label={t('logLabel')}
        className={`flex-1 space-y-3 overflow-y-auto ${compact ? 'p-3' : 'py-4'}`}
      >
        {messages.length === 0 && (
          <div>
            <p className="text-niebla">{t('empty')}</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {(['one', 'two', 'three'] as const).map((k) => (
                <li key={k}>
                  <Button
                    variant="secundario"
                    onClick={() => send(t(`suggestions.${k}`))}
                    disabled={busy}
                  >
                    {t(`suggestions.${k}`)}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <p
              className={`rounded-base max-w-[85%] px-4 py-2 whitespace-pre-wrap ${
                m.role === 'user' ? 'bg-pino text-papel sobre-pino' : 'bg-agua text-tinta'
              }`}
            >
              <span className="sr-only">
                {m.role === 'user' ? t('you') : t('assistantName')}
                {': '}
              </span>
              {m.content || (busy && i === messages.length - 1 ? t('thinking') : '')}
            </p>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {error && (
        <p role="alert" className={`rounded-base bg-agua px-4 py-2 ${compact ? 'mx-3' : ''}`}>
          {error}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
        className={`mt-2 flex flex-col gap-2 ${compact ? 'p-3' : ''}`}
      >
        <TextField
          label={t('inputLabel')}
          value={draft}
          maxLength={MAX_CHARS}
          onChange={(e) => setDraft(e.target.value)}
          autoComplete="off"
        />
        <div className="flex items-center justify-between gap-2">
          <Button variant="discreto" onClick={clear} disabled={busy || messages.length === 0}>
            {t('clear')}
          </Button>
          <Button type="submit" variant="accion" pending={busy} disabled={!draft.trim()}>
            {t('send')}
          </Button>
        </div>
      </form>
    </div>
  );
}
