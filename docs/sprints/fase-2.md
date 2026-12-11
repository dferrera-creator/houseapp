# Fase 2 · Ritual del domingo

**Meta del sprint:** el administrador completa el ritual semanal —lista de compras pre-llenada con la de la semana pasada, calendario revisado y plan enviado a la familia— en 10 minutos o menos.

**Fechas:** lunes 18 ene 2027 – viernes 29 ene 2027 (10 días hábiles). Se asume la fase 1 cerrada el 15 ene.
**Equipo:** una persona (producto, revisión de contenido) + Claude Code (construcción).

## Capacidad

| Quién | Días disponibles | Asignación | Notas |
|---|---|---|---|
| Persona | 10 de 10 | ~1 h/día de revisión + 1 h para revisar el calendario cultural | Decisión de proveedor de correo antes del día 3 |
| Claude Code | 10 de 10 | 10 días ideales | Construcción, pruebas y docs |
| **Plan** | | **7.5 días ideales (75 %)** | Margen de 2.5 días para correcciones de la fase 1 y la revisión |

Estimaciones en días ideales (d).

## Backlog

| Prioridad | Tarea | Est. | Depende de |
|---|---|---|---|
| P0 | **T1. Modelo de datos.** Migración: marcar artículos como "siempre" (recurrentes), `shopping_items.bought_at`, tabla `pantry_items` (despensa: tengo / me falta), `plan_sends` (instantánea del plan enviado: semana, quién, cuándo, contenido), `events.recurrence` (ninguna / semanal) y `cultural_dates` (fechas del calendario mexicano, solo lectura). RLS y matriz de permisos ampliada | 1.0 | Fase 1 |
| P0 | **T2. Lista abierta de la semana.** Al abrir una semana nueva, la lista se pre-llena con lo recurrente y lo que quedó sin comprar. Marcar comprado con un toque, agregar y quitar, agrupada por tienda. Función pura con pruebas | 1.0 | T1 |
| P0 | **T3. Despensa.** Pantalla simple "Tengo / Me falta" sobre los productos habituales; lo que falta pasa a la lista con un toque. Sin cantidades ni inventario exacto | 0.75 | T1, T2 |
| P0 | **T4. Calendario semanal.** Vista de 7 días con color por integrante, agregar, editar y quitar eventos (título, día, hora, integrante, todo el día), repetición semanal. Teclado completo y 360 px | 1.25 | T1 |
| P0 | **T5. Calendario cultural mexicano.** Capa de fechas (Día de Reyes, Candelaria, 5 de febrero, 10 de mayo, 16 de septiembre, Día de Muertos, posadas, etc.) que se puede mostrar u ocultar. Datos en un archivo revisable, no en código | 0.5 | T4, revisión de contenido |
| P0 | **T6. Pantalla "El plan del domingo".** Tres pasos guiados: lista, calendario de la semana que viene, enviar. Un solo botón cempasúchil por pantalla ("Enviar plan"); estados de avance visibles | 1.0 | T2, T4 |
| P0 | **T7. Enviar plan por correo.** Acción "Enviar plan": guarda la instantánea en `plan_sends` y manda un correo con la lista y la semana a los integrantes con cuenta; aviso "Plan enviado" con a quién llegó. Capa de envío con SMTP (Mailpit en pruebas); proveedor real por decidir | 1.0 | T6, decisión de proveedor |
| P0 | **T8. Medición y criterio de salida.** Eventos `ritual_started` y `plan_sent` con el tiempo entre ambos; prueba Playwright a 360 px del ritual completo con presupuesto de interacciones y de tiempo | 0.5 | T7 |
| P0 | **T9. Documentación.** `docs/ritual.md` y actualización de `docs/permisos.md` | 0.25 | T1–T8 |
| P1 | **T10. Editar un evento repetido** ("solo este" o "todos") | 0.5 | T4 |
| P2 | **T11. Vista mensual del calendario** | 0.5 | T4 |
| P2 | **T12. Lista como texto compartible** (copiar para WhatsApp) | 0.25 | T2 |

**Carga planeada:** P0 = 7.25 d, P1 = 0.5 d. Compromiso: P0 solamente más T10 si sobra tiempo (7.25–7.75 d, ≈75 %). P2 es lo primero que se recorta.

## Dependencias

- **Fase 1 cerrada con CI verde.** El CI del último push sigue corriendo; si falla algo, se corrige antes de empezar.
- **Proveedor de correo** (T7): necesito tu decisión antes del día 3 (ver dudas).
- **Revisión del calendario cultural** (T5, ≈1 h): fechas y nombres. El calendario escolar oficial de la SEP cambia cada año y queda fuera de esta fase.
- Nada de Stripe ni WhatsApp en esta fase.

## Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| El ritual se siente largo | No llega a repetirlo cada semana (rompe la métrica central) | Presupuesto de interacciones en la prueba e2e, pasos con valores ya llenos, y medir el tiempo real en `plan_sent` |
| La lista pre-llenada repite lo que ya no se necesita | La persona la ignora | Solo se copia lo marcado "siempre" y lo no comprado; quitar con un toque; medir cuántos se quitan |
| Quien no tiene cuenta no recibe el plan | El plan no llega a niños ni personal de apoyo | En esta fase llega solo a integrantes con cuenta y el aviso dice a quién; el enlace de lectura sin cuenta es de la fase 3 |
| Correos que caen en spam o no salen | El plan "enviado" no se lee | Dominio y SPF/DKIM al elegir proveedor; la instantánea queda en `plan_sends` y se ve en la app |
| Eventos repetidos mal calculados (cambio de horario, zonas) | Eventos en el día u hora equivocados | Cálculo en la zona horaria del hogar con pruebas de casos límite |
| Fechas culturales equivocadas o regionales | Pérdida de confianza | Solo fechas nacionales de alto consenso, revisadas por ti; archivo de datos con fuente |
| El criterio de 10 minutos depende de una persona real | Declarar cumplido algo no medido | La e2e verifica el presupuesto de interacciones y tiempo técnico; el tiempo humano se mide con los eventos y se reporta aparte |

## Definición de terminado

- [ ] Código revisado y fusionado; tipos, lint y pruebas en verde en CI.
- [ ] El ritual completo (lista → calendario → enviar plan) funciona en el navegador a 360 px y con teclado.
- [ ] Prueba de punta a punta: completar y enviar el plan en ≤ 10 minutos con el presupuesto definido en T8.
- [ ] Ningún hogar lee ni modifica listas, despensa, eventos ni planes de otro (matriz RLS ampliada).
- [ ] Todo texto visible en `messages/es-MX.json`; el botón dice "Enviar plan" y el aviso "Plan enviado".
- [ ] Documentación en `docs/` actualizada.

## Fechas clave

| Fecha | Evento |
|---|---|
| 15–17 ene | Cierre de la fase 1 y aprobación de este plan |
| 18 ene | Arranque: T1 y T2 |
| 20 ene | Necesito la decisión del proveedor de correo |
| 22 ene | Revisión intermedia: lista, despensa y calendario navegables |
| 27 ene | Pantalla "El plan del domingo" y envío funcionando |
| 28 ene | PR listo para revisión, con evidencia |
| 29 ene | Cierre y resumen de la fase |

## Dudas que cambian lo que se construye

1. **¿A quién llega "Enviar plan" si la mayoría no tiene cuenta?** Hoy solo los integrantes que aceptaron invitación tienen correo.
   *Propuesta:* en esta fase se envía a quienes tienen cuenta y a cualquier integrante al que el administrador le agregue un correo (campo opcional en Integrantes). El enlace de lectura sin correo llega en la fase 3.
2. **Proveedor de correo.** *Propuesta:* capa SMTP genérica (Mailpit en desarrollo y pruebas) y Resend para producción, que tiene nivel gratuito suficiente para la beta. Necesito tu visto bueno antes del día 3; la prueba e2e no depende de él.
3. **Repetición de eventos.** *Propuesta:* solo "cada semana" (cubre escuela, clases y rutinas). Repeticiones mensuales o anuales quedan fuera de V1.
4. **Calendario cultural.** *Propuesta:* solo fechas nacionales, con los nombres que tú apruebes, para 2027; el calendario escolar de la SEP queda para después.
