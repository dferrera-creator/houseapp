# Ritual del domingo (fase 2)

Cada semana el administrador revisa la lista, revisa el calendario y envía el plan a la familia. Meta: 10 minutos o menos.

## Pantallas

| Ruta | Qué hace | Quién |
|---|---|---|
| `/plan` | "El plan del domingo": tres pasos (lista → semana → enviar) de la semana que viene | administrador e integrantes; el personal de apoyo va a `/lista` |
| `/lista` | Lista de la semana en curso: marcar comprado, "Siempre", agregar y quitar | todos; el personal de apoyo solo lee |
| `/despensa` | "Tengo / Me falta" sobre los productos habituales; "Me falta" lo pasa a la lista sin duplicarlo | igual que la lista |
| `/calendario` | Semana de 7 días (anterior / siguiente), color por integrante, fechas culturales | igual que la lista |
| `/semana` | "Tu primera semana": solo se ve justo después del onboarding | todos |

El botón cempasúchil de `/plan` es "Continuar" en los pasos 1 y 2 y "Enviar plan" en el 3. El aviso al terminar dice "Plan enviado" y nombra a quién llegó.

## Reglas

- **Semana que se planea:** el lunes siguiente; si hoy es lunes, hoy (`planTargetWeek`). Se calcula en la zona horaria del hogar.
- **Lista de la semana nueva** (`open_week`, idempotente): copia de la lista anterior más reciente lo marcado "Siempre" y lo que no se marcó como comprado; todo vuelve sin marcar. Se crea la primera vez que alguien abre el paso 1 de `/plan` o `/lista`. Lo que cambie en la lista de esta semana después de abrir el plan no se vuelve a copiar.
- **Despensa:** "Me falta" agrega el producto a la lista en curso si no hay ya uno igual sin comprar. Los básicos se toman del catálogo de la fase 1 (despensa seca, limpieza e higiene esenciales).
- **Eventos semanales:** se repiten cada semana a la misma hora local, desde su primer día. Editar o quitar uno afecta a toda la serie (editar solo "este" queda para después).
- **Calendario cultural:** `src/data/fechas-culturales.json` (id y fecha); los nombres están en `messages/es-MX.json` bajo `cultural`. Solo fechas nacionales. La prueba revisa que cada fecha sea válida, esté en orden y tenga nombre. Para 2028 se agregan las fechas al archivo.

## Envío del plan

1. `enviarPlan` (acción del servidor, solo administrador) arma una instantánea: lista, eventos y fechas culturales de la semana.
2. `record_plan_send` la guarda en `plan_sends` y devuelve a quién mandarla: correo de la cuenta, o el que el administrador escribió en Integrantes (tabla `member_contacts`, que solo el administrador ve).
3. `src/lib/mail.ts` manda un correo por persona por SMTP (`SMTP_URL`, `MAIL_FROM`). Si uno falla, el aviso dice a quién y el plan queda guardado.
4. Se registra `plan_sent` con `elapsed_ms` (tiempo desde que se abrió el paso 1 en ese navegador), destinatarios, fallos, artículos y eventos.

Proveedor en producción: pendiente de decisión (propuesta: Resend por SMTP). Local y CI usan Mailpit (`smtp://127.0.0.1:54325`).

## Criterio "10 minutos"

`tests/e2e/ritual.spec.ts` completa el ritual con un presupuesto de 20 interacciones (el recorrido usa 10) y comprueba que tarde mucho menos de 10 minutos, a 360 px y en escritorio. No mide a una persona real: eso lo da `elapsed_ms` en `plan_sent`.

## Límites conocidos

- El plan llega solo a quien tiene cuenta o correo. El enlace de lectura sin correo es de la fase 3.
- No hay vista mensual ni edición "solo este evento" (P1/P2 de la fase).
