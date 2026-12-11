# Desarrollo local

```bash
pnpm install
cp .env.example .env.local   # completa con los valores de `supabase status`
pnpm exec supabase start     # requiere Docker
pnpm dev
```

- Correos de desarrollo (códigos de entrada): Mailpit en http://127.0.0.1:54324.
- `pnpm test` (lógica y componentes), `pnpm test:rls` (permisos; necesita un Postgres, ver `docs/permisos.md`), `pnpm build && pnpm test:e2e` (flujos; necesita Supabase local y `MAILPIT_URL` si no usas el puerto por defecto).
- En contenedores con un Chromium preinstalado, `PW_CHROMIUM_PATH=/ruta/a/chrome pnpm test:e2e`.

## Correo (fase 2)

El plan semanal sale por SMTP. En local, `supabase start` expone Mailpit con SMTP en el puerto 54325 (`supabase/config.jsonc`); pon en `.env.local`:

```
SMTP_URL=smtp://127.0.0.1:54325
MAIL_FROM=Casa en orden <plan@example.com>
```

Los correos se ven en http://127.0.0.1:54324. Sin `SMTP_URL`, "Enviar plan" guarda el plan pero avisa que el correo no salió.
