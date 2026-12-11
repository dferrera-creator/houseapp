# Despliegue en Railway

Estado: **preparado, todavía no funcional.** La app aún usa Supabase para el inicio de sesión y los datos. Un Postgres de Railway no trae esas piezas, así que desplegar hoy solo dejaría la base lista y la app sin poder entrar. Lo que falta está en "Siguiente paso".

## Lo que ya está

| Archivo | Para qué |
|---|---|
| `Dockerfile` | Instala, compila y arranca la app (`pnpm start`, puerto `PORT`) |
| `railway.json` | Usa el Dockerfile, corre las migraciones antes de cada despliegue y revisa `/api/health` |
| `scripts/migrate.mjs` | Aplica `supabase/migrations/*.sql` a un Postgres común y las registra en `schema_migrations`. Se puede correr varias veces sin repetir nada |
| `src/app/api/health/route.ts` | Chequeo de salud que no toca la base |

Probado: el script aplica las 4 migraciones en una base nueva, la segunda corrida no hace nada y sin `DATABASE_URL` falla con un mensaje claro. **No probado:** `docker build` ni el despliegue en Railway (mi entorno no llega a Docker Hub ni a Railway).

## Pasos tuyos en Railway

1. Crea un proyecto y agrega **PostgreSQL**.
2. Agrega un servicio desde este repositorio (rama `claude/blissful-keller-4lqbnf` hasta que se fusione a `main`).
3. En el servicio de la app, define `DATABASE_URL` como referencia al Postgres (`${{Postgres.DATABASE_URL}}`).
4. Cuando el siguiente paso esté hecho, define también `NEXT_PUBLIC_APP_URL`, `SMTP_URL` y `MAIL_FROM` (ver `docs/desarrollo.md`).

`DATABASE_SSL=true` solo si la conexión lo pide. Las migraciones crean los roles `anon` y `authenticated`: el usuario de Railway debe poder crear roles (el de Postgres de Railway puede).

## Siguiente paso: quitar la dependencia de Supabase

Se conserva la base de permisos (RLS) y sus 149 pruebas; cambia cómo la app llega a ella.

1. **Datos:** conexión directa con `pg`. Cada petición abre una transacción con `set local role authenticated` y las claims de la persona, igual que ya hacen las pruebas de permisos. Así las políticas siguen decidiendo quién ve qué.
2. **Sesión:** cookie firmada y tabla de códigos de un solo uso. El código de 6 dígitos sale por el mismo SMTP del plan semanal. Se reemplazan `src/lib/supabase/*`, `src/proxy.ts` y las acciones de `src/app/entrar`.
3. **Llamadas a `supabase-js`:** unas 40; se reescriben contra una capa pequeña con la misma forma (`from/select/eq/rpc`) para no tocar las pantallas.
4. **Pruebas:** se actualizan las e2e y el CI ya no necesita `supabase start`, solo Postgres y Mailpit.

Estimación: de 1.5 a 3 horas de construcción. Va como plan de sprint propio antes de empezar.

## Ruta rápida con Supabase (la que se usa hoy)

`railway.json` ya no corre `scripts/migrate.mjs` antes de cada despliegue: ese script es para un Postgres común y, contra Supabase, intentaría recrear roles y el esquema `auth`. Con Supabase las migraciones se aplican aparte: `supabase link` + `supabase db push`, o pegando en el editor SQL de Supabase, en orden, los archivos de `supabase/migrations/`.

## Aplicar todo de una vez en Supabase

`supabase/todas-las-migraciones.sql` es la suma de `supabase/migrations/*.sql` en orden, para pegar en el editor SQL de un proyecto nuevo. Se regenera con `cat supabase/migrations/*.sql > supabase/todas-las-migraciones.sql` cada vez que se agrega una migración.
