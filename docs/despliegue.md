# Despliegue en Railway

La app corre solo con **Postgres + SMTP**: no usa Supabase. Las migraciones están en `supabase/migrations/` (el nombre de la carpeta es histórico) y se aplican con `scripts/migrate.mjs`.

## Piezas

| Archivo | Para qué |
|---|---|
| `Dockerfile` | Instala, compila y arranca la app (`pnpm start`, puerto `PORT`) |
| `railway.json` | Usa el Dockerfile, corre las migraciones antes de cada despliegue y revisa `/api/health` |
| `scripts/migrate.mjs` | Aplica el shim de roles y `supabase/migrations/*.sql` a un Postgres común. Idempotente, con candado |
| `src/lib/db/` | Capa de datos: cada consulta corre en una transacción con `set local role` y las claims de la persona, así las políticas RLS siguen decidiendo quién ve qué |
| `src/lib/auth/` | Sesión propia: código de 6 dígitos por correo (hash, 10 min, 5 intentos) y cookie firmada |

## Pasos en Railway

1. Proyecto con **PostgreSQL** y un servicio desde este repositorio.
2. Variables del servicio de la app:

| Variable | Valor |
|---|---|
| `DATABASE_URL` | Referencia al Postgres: `${{Postgres.DATABASE_URL}}` |
| `SESSION_SECRET` | Cadena larga al azar (≥ 32 caracteres). `openssl rand -base64 48` |
| `APP_SECRET` | Otra cadena larga al azar (≥ 16) |
| `CRON_SECRET` | Otra cadena larga al azar (≥ 16) |
| `NEXT_PUBLIC_APP_URL` | La URL pública del servicio, con `https://` y sin `/` al final |
| `SMTP_URL` | La del proveedor de correo, p. ej. `smtps://usuario:clave@smtp.proveedor.com:465` |
| `MAIL_FROM` | `Casa en orden <correo@tu-dominio>` |
| `CRON_ALLOW_NOW` | `false` |
| `DATABASE_SSL` | `true` solo si la conexión lo exige |

3. Desplegar. Antes de arrancar, Railway corre `node scripts/migrate.mjs`.
4. Tarea programada (servicio cron de Railway) que llame cada ~15 minutos a `GET /api/cron/avisos` con `Authorization: Bearer <CRON_SECRET>`.

El usuario de Postgres de Railway puede crear roles, que es lo que necesitan las migraciones (`anon`, `authenticated`, `service_role`).

## Correo

Sin SMTP real nadie puede entrar: el código de acceso llega por correo. Propuesta: Resend por SMTP.

## Local

`.env.example` lista las variables. Con un Postgres vacío: `node scripts/migrate.mjs`, `pnpm build`, `pnpm start`. Mailpit en el puerto SMTP 1025 para ver los correos.
