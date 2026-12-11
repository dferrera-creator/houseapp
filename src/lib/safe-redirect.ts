/** Acepta solo rutas internas ("/hogar"); descarta URLs externas y trucos como "//sitio.com" o "/\sitio.com". */
export function safeNext(value: unknown, fallback = '/hogar'): string {
  if (typeof value !== 'string') return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
