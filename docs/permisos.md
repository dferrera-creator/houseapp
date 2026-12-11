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

### Fase 1: onboarding, lista y semana

| Dato | Administrador | Integrante | Personal de apoyo |
|---|---|---|---|
| Respuestas del onboarding (`onboarding_answers`) | ver | ver | no |
| Lista y artículos (`shopping_lists`, `shopping_items`) | ver, crear, editar, borrar | ver, crear, editar, borrar | solo ver |
| Eventos (`events`) | ver, crear, editar, borrar | ver, crear, editar, borrar | solo ver |
| Armar la primera semana (`save_onboarding`) | sí, una sola vez | no | no |
| Medición (`product_events`) | solo por `track_event` | solo por `track_event` | solo por `track_event` |

Editar su propia edad o nombre: cada quien en su registro; el administrador en todos. Al quitar a un integrante, sus eventos se quedan sin dueño (`on delete set null`).

### Fase 2: ritual del domingo

| Dato | Administrador | Integrante | Personal de apoyo |
|---|---|---|---|
| Despensa (`pantry_items`) | ver, crear, editar, borrar | ver, crear, editar, borrar | solo ver |
| Marcar comprado / "Siempre" en la lista | sí | sí | no |
| Repetir un evento cada semana (`events.recurrence`) | sí | sí | no |
| Correos de integrantes (`member_contacts`) | ver, crear, editar, borrar | no | no |
| Planes enviados (`plan_sends`) | ver | ver | ver |
| Abrir la lista de una semana (`open_week`) | sí | sí | no |
| Ver a quién llegaría el plan (`plan_recipients`) | sí | no | no |
| Enviar el plan (`record_plan_send`) | sí | no | no |

`plan_sends` no admite escritura directa: solo `record_plan_send`. Las dos funciones de plan leen `auth.users` por dentro y nunca devuelven correos de otro hogar (probado).

### Fase 4: finanzas ligera

| Dato | Administrador | Integrante | Personal de apoyo |
|---|---|---|---|
| Pagos recurrentes (`recurring_bills`) | ver, crear, editar, borrar | ver, crear, editar, borrar | no |
| Pagos marcados (`bill_payments`) | ver, marcar, deshacer | ver, marcar, deshacer | no |

El personal de apoyo no ve dinero: ni la pantalla (`/finanzas` solo le dice que no está disponible) ni las tablas. `paid_by` lo pone la base con la sesión (`default auth.uid()`); nadie puede escribirlo. Un pago solo puede apuntar a un recibo del mismo hogar (llave compuesta). Los avisos automáticos leen estas tablas con el rol de servicio.

**Decisión abierta:** el plan por correo y el enlace público incluyen el *nombre y la fecha* de los pagos de la semana (nunca montos). Quienes reciben el plan, incluido el personal de apoyo con correo, verían esos nombres. Ver `docs/finanzas.md`.

### Fase 5: tareas y retos

| Dato | Administrador | Integrante | Personal de apoyo |
|---|---|---|---|
| Tareas (`chores`) | ver, crear, editar, borrar | ver, crear, editar, borrar | solo ver |
| Tareas hechas (`chore_completions`) | ver, marcar, deshacer | ver, marcar, deshacer | ver, marcar, deshacer |
| Reto (`challenges`) | ver, crear, cerrar, borrar | ver, crear, cerrar | no |
| Puntos del reto (`challenge_checkins`) | ver, sumar, quitar | ver, sumar, quitar | no |

Un reto abierto por hogar (índice único parcial). Un punto por persona y día (`unique`). El responsable de una tarea y el integrante de un punto deben ser del mismo hogar (llaves compuestas).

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

### Fase 3: enlace y avisos

| Dato / función | Administrador | Integrante | Personal de apoyo | Anónimo |
|---|---|---|---|---|
| Enlaces (`share_links`), preferencias de avisos | ver; crear/desactivar/ajustar con funciones | no | no | no |
| `get_shared_plan(hash)` | sí | sí | sí | sí, solo con token válido; devuelve la versión pública |
| `notification_log` | no | no | no | no (solo servicio) |
| `service_*` | no | no | no | no (solo `service_role`) |

## Fase 8: presupuesto y mascotas

| Tabla | Administrador | Integrante | Personal de apoyo | Otro hogar |
|---|---|---|---|---|
| `transactions`, `budgets` | leer y escribir | leer y escribir | nada | nada |
| `pets`, `pet_records` | leer y escribir | leer y escribir | solo leer | nada |

## Fase 9: notificaciones

| Tabla | Quién | Qué |
|---|---|---|
| `notification_reads` | cada persona | lee, marca y borra solo sus propias filas; `user_id` lo pone la base (`auth.uid()`), no se puede falsificar |

Los avisos no se guardan: se calculan con los datos que esa persona ya puede ver (el personal de apoyo no recibe avisos de finanzas ni de presupuesto).
