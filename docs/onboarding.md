# Onboarding (fase 1)

Un hogar nuevo contesta cuatro preguntas y llega a una semana armada: lista de compras y calendario.

## Flujo

`/entrar` → `/crear-hogar` → `/bienvenida` (4 preguntas) → `/semana`.
Quien ya contestó que abra `/bienvenida` vuelve a `/semana`. Solo el administrador contesta; un integrante que llega antes ve "El administrador todavía está armando la semana".
El avance se guarda en el navegador (`onboarding:<id del hogar>`), así que recargar no pierde respuestas.

## Las cuatro preguntas

1. Cuántas personas viven en casa (1 a 20).
2. Niños: nombre y edad (0 a 17). Se crean como integrantes sin cuenta, con color.
3. Dónde compran: tianguis, súper o ambos.
4. Qué día planean la semana (domingo por defecto).

## Cómo se arma la lista

Código en `src/lib/onboarding/` (`catalog.ts`, `generate.ts`, `payload.ts`, `time.ts`).

- Catálogo de unos 58 artículos con cantidad por persona o por niño, paso de redondeo, prioridad (1 a 3), si hay en tianguis y si es esencial.
- Equivalentes de persona: niño de menos de 2 años pesa 0.2, de menos de 6 años 0.5, de menos de 12 años 0.7; después 1.
- Máximo 30 artículos: se llenan por prioridad y, dentro de cada una, se reparten por categoría.
- Quien compra solo en tianguis no recibe artículos que ahí no hay, salvo los esenciales.
- Los textos viven en `messages/es-MX.json` (`catalog`, `categories`, `units`).

**Para cambiar el catálogo:** edita `catalog.ts` y las claves del mismo id en `es-MX.json`; `pnpm test` revisa que cada artículo tenga texto.

## Cómo se arma la semana

Los próximos 7 días en la zona horaria del hogar: plan de 10:00 a 10:10 el día elegido; mandado ese mismo día por la tarde (tianguis 13:00, súper 16:30; dos si compran en ambos); escuela de lunes a viernes de 8:00 a 14:00 para niños de 3 a 17 años.

## Guardado y medición

`save_onboarding` (RPC, solo administrador, una vez) guarda respuestas, niños, lista y eventos en una transacción. `track_event('onboarding_completed')` guarda `elapsed_ms`. En `/semana` se puede quitar o agregar artículos, quitar o mover eventos, y editar o quitar integrantes.

## Criterio "menos de 3 minutos"

La prueba e2e (`tests/e2e/onboarding.spec.ts`) fija un presupuesto de 25 interacciones (el recorrido usa 16) y comprueba que el trayecto sea menor a 3 minutos. Eso no mide a una persona real: el tiempo humano se mide con `elapsed_ms` en la beta.
