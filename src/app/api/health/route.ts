/** Para el chequeo de salud de Railway: responde sin tocar la base de datos. */
export function GET() {
  return Response.json({ ok: true });
}
