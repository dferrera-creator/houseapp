# Desarrollo local

Necesitas Node 22, pnpm y un Postgres 16+ (sin Docker obligatorio).

```bash
pnpm install
cp .env.example .env.local   # completa DATABASE_URL, SESSION_SECRET, APP_SECRET y CRON_SECRET
node scripts/migrate.mjs     # aplica las migraciones a la base de DATABASE_URL
pnpm dev
```

- Correos de desarrollo (códigos de entrada y plan): Mailpit con SMTP en el puerto 1025 y web en http://127.0.0.1:8025.
- `pnpm test` (lógica y componentes), `pnpm test:rls` (permisos y capa de datos; necesita un Postgres, ver `docs/permisos.md`), `pnpm build && pnpm test:e2e` (flujos; necesita la app con una base migrada, un SMTP de prueba y `MAILPIT_URL` si no usas el puerto por defecto 8025).
- Para las pruebas de punta a punta pon `AUTH_IP_LIMIT=1000` en `.env.local`: todas las pruebas entran desde la misma dirección.
- En contenedores con un Chromium preinstalado, `PW_CHROMIUM_PATH=/ruta/a/chrome pnpm test:e2e`.

## Correo

Los códigos de entrada y el plan semanal salen por SMTP (`SMTP_URL`, `MAIL_FROM`). Sin `SMTP_URL` no se puede entrar. Los correos de desarrollo se ven en Mailpit.
