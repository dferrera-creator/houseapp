# Fase 5 · Tareas y retos

**Meta del sprint:** la familia reparte las tareas de la casa de la semana en una vista sencilla y puede lanzar un reto familiar mínimo, sin que nadie tenga que instalar nada ni capturar de más.

**Fechas:** lunes 15 feb – viernes 26 feb 2027 (junto con la fase 4).
**Equipo:** una persona (revisión) + Claude Code.

## Capacidad

| Quién | Días disponibles | Asignación | Notas |
|---|---|---|---|
| Persona | 10 de 10 | ~1 h/día | Revisa textos |
| Claude Code | 10 de 10 | 10 días ideales | |
| **Plan** | | **3.5 días ideales (35 %)** | |

## Backlog

| Prioridad | Tarea | Est. | Depende de |
|---|---|---|---|
| P0 | **T1. Modelo de datos.** `chores` (título, responsable opcional, repetición ninguna/semanal, día de la semana), `chore_completions` (una por tarea y semana), `challenges` (título, meta, fecha final) y `challenge_checkins`. RLS: administración e integrantes escriben; el personal de apoyo solo ve las tareas | 0.5 | Fase 4 |
| P0 | **T2. Lógica de la semana.** Función pura: qué tareas tocan cada día, estado hecho/pendiente, progreso de un reto. Pruebas | 0.5 | T1 |
| P0 | **T3. Pantalla `/tareas`.** Vista semanal con color por integrante, marcar hecha, alta/edición/baja | 1.0 | T2 |
| P0 | **T4. Retos (mínimo).** Sección dentro de `/tareas`: un reto activo por hogar, barra de progreso, "Sumar" por persona | 0.75 | T2 |
| P0 | **T5. Tareas en el plan.** Las tareas de la semana en la instantánea, correo y vista pública | 0.25 | T2 |
| P0 | **T6. Navegación, pruebas y docs.** Menú con Finanzas y Tareas a 360 px, RLS con mutación, e2e, `docs/tareas.md` | 0.5 | T1–T5 |

## Dependencias
- Fase 4 (menú y estructura de instantánea).

## Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Gamificación excesiva | Presión en niños | Sin rankings ni castigos; solo progreso conjunto |
| Menú saturado | Mala navegación móvil | Envoltura de enlaces y revisión a 360 px |
| Nombres de menores en el enlace público | Privacidad | Respeta la opción existente "mostrar nombres de niños" |

## Definición de hecho
- [ ] Código revisado y mezclado, pruebas pasando, sin errores de tipos
- [ ] 360 px y teclado
- [ ] Aislamiento por hogar probado
- [ ] Docs breves

## Fechas clave
| Fecha | Evento |
|---|---|
| 15 feb | Inicio |
| 26 feb | Cierre y demo |

## Dudas (con propuesta)
1. ¿Reto por hogar o varios? **Propuesta: uno activo a la vez.**
2. ¿Rotación automática de tareas? **Propuesta: fuera de V1.**
