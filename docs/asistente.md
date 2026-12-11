# Asistente con IA

Dos entradas a la misma conversación: la sección `/asistente` (en la navegación) y un chatbot flotante en todas las pantallas con sesión (se oculta en `/asistente`). El historial vive en `sessionStorage` de la pestaña, así que ambas lo comparten.

## Fase 1 (actual): solo lectura

- `POST /api/asistente` (`src/app/api/asistente/route.ts`): valida sesión, tope de 12 mensajes por minuto por persona, cuerpo con zod (máx. 20 mensajes de 2000 caracteres) y responde en streaming de texto.
- El contexto (`src/lib/asistente/context.ts`) se arma con el cliente de la persona, bajo RLS: integrantes (sin correos), lista de la semana, calendario de esta semana y la siguiente, y despensa. No abre ni crea listas.
- El personal de apoyo (`staff`) no tiene asistente: el botón y la sección no aparecen y la API responde 403.
- Variables: `ANTHROPIC_API_KEY` (sin ella, el asistente muestra que no está disponible) y `ANTHROPIC_MODEL` (por defecto `claude-sonnet-5-5`).

## Fase 2 (pendiente): escritura

Herramientas para agregar artículos, crear eventos y marcar despensa, siempre con confirmación de la persona antes de ejecutar, reutilizando las Server Actions existentes (misma RLS). El prompt hoy le dice al modelo que no puede modificar nada; se cambia al activar esta fase.
