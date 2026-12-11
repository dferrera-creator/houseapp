/** Límite sencillo por instancia: frena a quien prueba enlaces al azar. Se reinicia al reiniciar el servidor. */
const hits = new Map<string, { count: number; reset: number }>();

export function allow(key: string, limit = 60, windowMs = 60_000, now = Date.now()): boolean {
  const h = hits.get(key);
  if (!h || h.reset <= now) {
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
    hits.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  h.count += 1;
  return h.count <= limit;
}
