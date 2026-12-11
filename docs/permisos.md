# Permisos y RLS

Fuente de verdad: `supabase/migrations/20261214000100_hogares.sql`. Las pruebas están en `tests/rls/permisos.test.ts` (`pnpm test:rls`).

## Roles

| Rol | Quién es | Qué ve |
|---|---|---|
| `admin` | La persona que paga. Uno por hogar | Todo el hogar, integrantes e invitaciones |
| `member` | Integrante con cuenta | Hogar e integrantes; no ve invitaciones |
| `staff` | Personal de apoyo | Solo el nombre del hogar y su propio registro |

## Matriz (hogar propio)

| Acción | admin | member | staff |
|---|:-:|:-:|:-:|
| Ver el hogar | sí | sí | sí |
| Ver a todos los integrantes | sí | sí | no (solo su registro) |
| Renombrar / borrar el hogar | sí | no | no |
| Agregar o quitar integrantes | sí | no | no |
| Editar el nombre o color de otro integrante | sí | no | no |
| Editar su propio nombre o color | sí | sí | sí |
| Cambiar el rol de alguien (`set_member_role`) | sí, nunca a `admin` | no | no |
| Crear, ver o revocar invitaciones | sí | no | no |

Hogar ajeno: ninguna lectura ni escritura, para ningún rol. Sin sesión (`anon`): sin acceso a las tablas; solo `get_invitation_preview`.

## Cómo está construido

- **RLS activado en todas las tablas**; una prueba falla si una tabla nueva de `public` no lo tiene.
- **Privilegios por columna:** `authenticated` no puede actualizar `role`, `user_id` ni `household_id`; esos cambios solo ocurren dentro de las funciones.
- Funciones auxiliares (`private.is_member_of`, `has_role`, `can_see_household_data`) con `security definer` y `search_path` vacío, en un esquema que la API no expone. Evitan la recursión de políticas.
- Las funciones públicas niegan `EXECUTE` a `public` y lo conceden solo a quien corresponde.

## Para módulos nuevos

Toda tabla con datos del hogar lleva `household_id`, RLS activado y políticas basadas en `private.can_see_household_data(household_id)` (lectura) y `has_role(..., 'admin')` o `can_see_household_data` (escritura, según el módulo). Agrega a `permisos.test.ts` la matriz de la tabla nueva: 2 hogares × 3 roles × leer/crear/editar/borrar.

## Cómo se prueba

`pnpm test:rls` crea una base limpia, aplica un shim mínimo de Supabase (`tests/rls/supabase-shim.sql`: roles `anon`/`authenticated`, `auth.users`, `auth.uid()`) y todas las migraciones, y ejecuta cada caso con el rol y las claims de la persona. Variable: `RLS_ADMIN_URL` (por defecto `postgres://postgres:postgres@127.0.0.1:5432/postgres`).
