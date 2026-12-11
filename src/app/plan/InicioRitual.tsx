'use client';

import { useEffect } from 'react';

/** Marca el inicio del ritual en este navegador para medir cuánto tarda en enviarse el plan. */
export function InicioRitual({ active }: { active: boolean }) {
  useEffect(() => {
    if (active && !sessionStorage.getItem('ritual:inicio')) sessionStorage.setItem('ritual:inicio', String(Date.now()));
  }, [active]);
  return null;
}
