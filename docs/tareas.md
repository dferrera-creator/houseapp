# Tareas y retos (fase 5)

## Tareas
- `/tareas` muestra la semana en curso (lunes a domingo) agrupada por día, con el color de cada integrante. Cada tarea es **semanal** (se repite) o **solo esta semana**. "Marcar hecha" guarda una fila por tarea y semana, así que cada lunes empieza limpia sin borrar nada.
- Cualquiera del hogar, incluido el personal de apoyo, puede marcar o desmarcar; solo administración e integrantes crean, editan y quitan.
- Las tareas de la semana del plan van en el correo, el enlace público y el envío automático (como foto del domingo; no dicen si ya se hicieron). Los menores se ocultan en el enlace salvo que se active "mostrar nombres de niños".

## Reto familiar (mínimo)
- Uno abierto por hogar, con título, meta (1–200 puntos) y fecha de fin.
- Cada persona suma **un punto al día** para sí; el avance es conjunto (barra con `role="progressbar"`). No hay posiciones ni comparaciones.
- El administrador o un integrante lo cierra; al cerrarlo se puede crear otro. Solo administración puede borrarlo.
- El personal de apoyo no ve el reto.

## Código
- `src/lib/tareas/week.ts` (lógica pura) y `data.ts` (carga para el plan); `src/app/tareas/`.
- Migración `20270315000800_tareas.sql`.

## Fuera de la versión 1
Rotación automática de tareas, recordatorios por tarea, varios retos a la vez, historial de retos cerrados.
