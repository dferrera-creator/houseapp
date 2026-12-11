# Arquitectura (fase 0)

## Piezas

| Capa | Tecnología | Notas |
|---|---|---|
| Web | Next.js 16 (App Router), TypeScript estricto, Tailwind 4 | Responsiva desde 360 px, es-MX |
| Textos | `next-intl`, `messages/es-MX.json` | Una regla de lint (`react/jsx-no-literals`) falla si hay texto visible en JSX fuera del archivo |
| Datos y auth | Postgres (Railway) con RLS; sesión propia | Migraciones en `supabase/migrations/` (nombre histórico), aplicadas con `scripts/migrate.mjs` |
| Pruebas | Vitest (lógica y componentes), Postgres real (permisos), Playwright (flujos) | `pnpm test`, `pnpm test:rls`, `pnpm test:e2e` |
| CI | GitHub Actions (`.github/workflows/ci.yml`) | Tipos, lint, pruebas, build, permisos y e2e con Postgres y Mailpit |

## Flujo de datos

- Las pantallas son Server Components que leen con el cliente de datos de la persona (`src/lib/db/server.ts`), que tiene la forma de `supabase-js` pero va directo a Postgres. Cada consulta corre en una transacción con `set local role authenticated` y las claims de la persona: **toda lectura y escritura pasa por RLS**. El rol `service_role` solo lo usa la tarea programada de avisos.
- Las escrituras son Server Actions (`actions.ts` junto a cada pantalla). Las que tocan varias tablas o reglas (crear hogar, invitar, aceptar, cambiar rol) son funciones SQL `security definer` expuestas como RPC.
- `src/proxy.ts` verifica la cookie de sesión y manda a `/entrar` a quien no la tenga en `/hogar` o `/crear-hogar`.

## Inicio de sesión

Sin contraseña: correo → código de 6 dígitos. El código se guarda solo como hash (`login_codes`), vence a los 10 minutos, se quema a los 5 intentos fallidos y hay un tope de solicitudes por correo y por IP. Al acertar se crea la cuenta (primera vez) y una cookie firmada con `SESSION_SECRET` (`HttpOnly`, `SameSite=Lax`, 30 días). Ver `src/lib/auth/`. El correo con el código sale por el mismo SMTP que el plan semanal.

## Invitaciones

1. La persona administradora agrega a un integrante (un registro del hogar, con o sin cuenta).
2. `create_invitation` devuelve el token **una sola vez**; en la base solo se guarda su hash SHA-256. Vence en 7 días y una invitación nueva revoca la anterior.
3. El enlace `/invitacion/<token>` muestra a qué hogar invitan (`get_invitation_preview`, accesible sin sesión). Para unirse hace falta sesión; `accept_invitation` liga la cuenta al registro existente.
4. Si la invitación trae un correo, solo esa cuenta puede aceptarla.

En la fase 0 el administrador comparte el enlace (copiar o WhatsApp). El envío de la invitación por correo queda para la fase 3, junto con el proveedor de correo.

## Decisiones y límites conocidos

- **Un hogar por persona** en V1 (`getMyHousehold` toma el más antiguo). El modelo de datos ya permite varios.
- **Un administrador por hogar**, forzado con un índice único; el rol de administrador no se transfiere ni se asigna por API.
- Los integrantes pueden existir sin cuenta (`user_id` nulo); es la base de "la familia no instala nada".
- Máximo 6 integrantes con color (los seis colores del calendario).
