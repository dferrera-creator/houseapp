# Casa en orden

Web app de administración del hogar para familias en México (suscripción mensual por hogar).

## Requisitos

- Node 22 y pnpm 10
- Docker, para correr Supabase local (`supabase start`)

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Servidor de desarrollo |
| `pnpm typecheck` / `pnpm lint` | Tipos y lint (falla si hay texto visible fuera de `messages/es-MX.json`) |
| `pnpm test` | Pruebas de lógica (Vitest) |
| `pnpm test:rls` | Pruebas de permisos contra Postgres |
| `pnpm test:e2e` | Flujos de punta a punta (Playwright) |

Más en `docs/`.
