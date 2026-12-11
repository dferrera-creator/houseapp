# Arquitectura (fase 0)

## Piezas

| Capa | Tecnología | Notas |
|---|---|---|
| Web | Next.js 16 (App Router), TypeScript estricto, Tailwind 4 | Responsiva desde 360 px, es-MX |
| Textos | `next-intl`, `messages/es-MX.json` | Una regla de lint (`react/jsx-no-literals`) falla si hay texto visible en JSX fuera del archivo |
| Datos y auth | Supabase (Postgres, Auth, RLS) | Migraciones en `supabase/migrations/` |
| Pruebas | Vitest (lógica y componentes), Postgres real (permisos), Playwright (flujos) | `pnpm test`, `pnpm test:rls`, `pnpm test:e2e` |
| CI | GitHub Actions (`.github/workflows/ci.yml`) | Tipos, lint, pruebas, build, permisos y e2e con Supabase local |

## Flujo de datos

- Las pantallas son Server Components que leen con el cliente de Supabase de la persona (`src/lib/supabase/server.ts`). Nunca se usa la llave de servicio: **toda lectura y escritura pasa por RLS**.
- Las escrituras son Server Actions (`actions.ts` junto a cada pantalla). Las que tocan varias tablas o reglas (crear hogar, invitar, aceptar, cambiar rol) son funciones SQL `security definer` expuestas como RPC.
- `src/proxy.ts` refresca la sesión en cada petición y manda a `/entrar` a quien no la tenga en `/hogar` o `/crear-hogar`.

## Inicio de sesión

Sin contraseña: correo → código de 6 dígitos (o enlace del mismo correo). El enlace cae en `/auth/confirm`, que canjea el token y redirige solo a rutas internas (`src/lib/safe-redirect.ts`). El código es la vía principal porque en el celular el enlace suele abrirse en otro navegador. La plantilla del correo está en `supabase/templates/codigo.html`.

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
