# Migración a Railway Postgres (sin Supabase)

**Meta del sprint:** el MVP actual (inicio de sesión, onboarding y ritual del domingo con envío de correo) corre en Railway usando solo su Postgres y un SMTP, sin Supabase, con las mismas reglas de permisos y las pruebas en verde.

**Duración:** 2–3 días de trabajo. **Equipo:** una persona (cuenta de Railway, proveedor de correo, prueba en la URL real) + Claude Code (construcción).

## Capacidad

| Quién | Tiempo | Notas |
|---|---|---|
| Persona | ~45 min en total | Crear el proyecto en Railway, pegar variables, elegir proveedor de correo, probar en la URL |
| Claude Code | 3.75 días ideales | Construcción y pruebas (no puedo llegar a Railway desde mi entorno: lo probado aquí es contra Postgres local) |

Carga: 3.75 d de ~5 d disponibles (75 %).

## Backlog

| Prioridad | Tarea | Est. | Depende de |
|---|---|---|---|
| P0 | **T1. Capa de datos.** Pool de `pg`; cada petición corre en una transacción con `set local role authenticated` y las claims de la persona, para que las políticas RLS sigan decidiendo. Cliente con la misma forma que `supabase-js` (`from/select/eq/is/gt/gte/lt/lte/ilike/order/limit/maybeSingle/insert/update/delete`, `rpc`) para no reescribir las pantallas. Pruebas contra Postgres real | 1.25 | — |
| P0 | **T2. Sesión propia.** Migración con `login_codes` (código con hash, caducidad de 10 min, intentos máximos) y cookie de sesión firmada con `SESSION_SECRET`. Límite de envíos por correo | 0.75 | T1 |
| P0 | **T3. Reemplazar el inicio de sesión.** `src/proxy.ts`, `getMyHousehold`, acciones de `/entrar`, cerrar sesión, `/auth/confirm` (se elimina el enlace mágico; queda el código de 6 dígitos) y la invitación | 0.5 | T2 |
| P0 | **T4. CI y e2e.** Reemplazar `supabase start` por un servicio Postgres y Mailpit; ajustar helpers; mantener las 24 e2e y las 149 pruebas de permisos | 0.75 | T3 |
| P0 | **T5. Despliegue y prueba en la URL.** Variables en Railway, migraciones previas al despliegue (ya hechas), prueba de humo y ritual completo en la URL real | 0.5 | T4, tus pasos |
| P1 | **T6. Limpieza.** Quitar `@supabase/*` y la CLI; documentar en `docs/despliegue.md` y `docs/arquitectura.md` | 0.25 | T5 |

## Dependencias

- **Correo en producción (bloquea entrar).** El código de acceso sale por correo: sin SMTP real nadie puede iniciar sesión en Railway. Propuesta: Resend por SMTP (nivel gratuito); necesito `SMTP_URL` y `MAIL_FROM`. Para una primera prueba solo tuya basta una cuenta de Resend sin dominio propio.
- Proyecto de Railway con PostgreSQL y un servicio desde este repositorio (pasos en `docs/despliegue.md`).

## Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| La capa tipo `supabase-js` se comporta distinto en algún caso | Una pantalla falla o devuelve de más | Cubrir cada llamada usada hoy con pruebas contra Postgres; las 24 e2e recorren todas las pantallas |
| Una consulta corre sin cambiar de rol | Se saltaría RLS y se vería otro hogar | Un solo punto de entrada que siempre abre transacción y cambia de rol; prueba que falla si se consulta como superusuario |
| Fuerza bruta sobre el código de 6 dígitos | Cuenta ajena | Hash, caducidad de 10 minutos, 5 intentos y límite por correo y por IP |
| Cookie de sesión robada o falsificada | Suplantación | Firma con secreto largo, `HttpOnly`, `Secure`, `SameSite=Lax`, caducidad |
| El usuario de Railway no puede crear roles | Fallan las migraciones | El script lo avisa; en Railway el usuario de Postgres sí puede |
| No puedo probar contra Railway desde aquí | Un fallo solo aparece al desplegar | Prueba de humo y checklist en T5 contigo, con la URL |

## Definición de terminado

- [ ] Sin dependencias de Supabase en el código ni en el CI.
- [ ] 149 pruebas de permisos y las 24 e2e en verde en CI.
- [ ] Ningún hogar lee datos de otro (misma matriz de permisos).
- [ ] Entras en la URL de Railway con un código por correo, haces el onboarding y envías el plan.
- [ ] `docs/despliegue.md` y `docs/arquitectura.md` actualizados.

## Para ver la app antes de terminar este sprint

La app actual necesita Supabase para entrar, así que **hoy un despliegue en Railway solo mostraría la pantalla de inicio**. Dos formas de verla funcionando ya:
1. **Rápida (≈20 min tuyos):** servicio en Railway + un proyecto gratuito de Supabase (aplicar las 4 migraciones y definir sus variables). Sin cambios de código.
2. **Completa:** este sprint.
