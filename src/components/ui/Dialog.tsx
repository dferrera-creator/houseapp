'use client';

import { useEffect, useId, useRef } from 'react';
import { Button } from './Button';

/**
 * Diálogo modal sobre <dialog>: el navegador atrapa el foco, cierra con Escape
 * y devuelve el foco a quien lo abrió.
 */
export function Dialog({
  open,
  onClose,
  title,
  closeLabel,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-3xl bg-papel p-6 shadow-2xl text-tinta backdrop:bg-tinta/50"
    >
      <h2 id={titleId} className="text-titulo-3">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
      <div className="mt-6 flex justify-end">
        <Button variant="secundario" onClick={onClose}>
          {closeLabel}
        </Button>
      </div>
    </dialog>
  );
}
