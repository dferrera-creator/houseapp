'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

type ToastContextValue = { show: (message: string) => void };
const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>');
  return ctx;
}

/**
 * Confirmaciones breves ("Enlace copiado"). Responden a una acción de la persona;
 * la región en vivo siempre existe en el DOM para que los lectores de pantalla la anuncien.
 */
export function ToastProvider({
  children,
  durationMs = 4000,
}: {
  children: React.ReactNode;
  durationMs?: number;
}) {
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback(
    (m: string) => {
      setMessage(m);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setMessage(''), durationMs);
    },
    [durationMs],
  );
  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 flex justify-center px-4"
      >
        {message && (
          <p className="rounded-base bg-pino px-4 py-3 text-papel shadow-lg">{message}</p>
        )}
      </div>
    </ToastContext.Provider>
  );
}
