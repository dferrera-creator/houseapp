import type { Member } from '@/lib/household';

/** Color del integrante (barra) y su tinte suave (fondo de chip). Sin dueño: gris niebla. */
export function memberColor(m: Member | undefined) {
  const base = m?.color_index ? `var(--integrante-${m.color_index})` : 'var(--niebla)';
  return { base, soft: `color-mix(in srgb, ${base} 16%, white)` };
}
