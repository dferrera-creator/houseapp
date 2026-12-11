# Fase 1 · Onboarding y Familia

**Meta del sprint:** un usuario nuevo contesta cuatro preguntas y llega, en menos de 3 minutos, a una primera semana ya armada (lista de compras y eventos) que solo tiene que editar.

**Fechas:** lunes 4 ene 2027 – viernes 15 ene 2027 (10 días hábiles). Del 28 al 30 dic queda libre para cerrar la revisión de la fase 0.
**Equipo:** una persona (producto, revisión, contenido del catálogo) + Claude Code (construcción).

## Capacidad

| Quién | Días disponibles | Asignación | Notas |
|---|---|---|---|
| Persona | 10 de 10 | ~1 h/día de revisión + 2 h para validar el catálogo | El catálogo de despensa necesita ojo local (ver dependencias) |
| Claude Code | 10 de 10 | 10 días ideales | Construcción, pruebas y docs |
| **Plan** | | **7.25 días ideales (72.5 %)** | Margen de 2.75 días para imprevistos, correcciones de revisión y lo que salga del e2e de la fase 0 |

Estimaciones en días ideales (d).

## Backlog

| Prioridad | Tarea | Est. | Depende de |
|---|---|---|---|
| P0 | **T1. Modelo de datos.** Migración con: respuestas del onboarding en `households` (personas en casa, tienda preferida, día de plan), `birth_year` en `household_members`, `shopping_lists` y `shopping_items` (con tienda), `events` (título, día/hora, integrante, todo el día). RLS en todo y matriz de permisos ampliada en `tests/rls` | 1.0 | Fase 0 fusionada |
| P0 | **T2. Catálogo base de despensa (es-MX).** ~60 productos con categoría, tienda sugerida (tianguis o súper) y cantidad por persona y por franja de edad de los niños. Es un archivo de datos revisable, no código | 1.0 | Revisión de contenido (ver dependencias) |
| P0 | **T3. Generador de la primera lista.** Función pura y determinista: respuestas → lista dividida por tienda, con tope de unos 30 artículos. Pruebas con Vitest por cada combinación relevante | 0.5 | T2 |
| P0 | **T4. Generador de la primera semana.** Función pura: respuestas → eventos de la semana (plan del día elegido, mandado, escuela de lunes a viernes si hay niños en edad escolar), con el color de cada integrante | 0.5 | T1 |
| P0 | **T5. Asistente de cuatro preguntas.** Una pregunta por pantalla en móvil, con avance visible, valores por omisión y teclado completo: cuántas personas, edades de los niños, dónde compran (tianguis, súper o ambos), qué día planean. Un solo botón cempasúchil por pantalla | 1.25 | T1, componentes de fase 0 |
| P0 | **T6. Integrantes dentro del mismo flujo.** Las edades de los niños crean integrantes (nombre y edad) en la misma pantalla; agregar, editar y quitar sin salir del flujo. Reutiliza `household_members` de la fase 0 | 0.75 | T5 |
| P0 | **T7. Pantalla "Tu primera semana".** Lista por tienda y semana de 7 días, ya llenas. Edición ligera: quitar o agregar un artículo, quitar o mover un evento. Pantalla vacía y errores con texto que invita a actuar | 1.0 | T3, T4, T5 |
| P0 | **T8. Medición y prueba del criterio de salida.** Evento de producto con el tiempo desde la primera pregunta hasta ver la semana; prueba Playwright de punta a punta a 360 px que cuenta interacciones y verifica el tiempo | 0.5 | T7 |
| P0 | **T9. Documentación.** `docs/onboarding.md` (preguntas, reglas del catálogo, cómo cambiarlas) y actualización de `docs/permisos.md` | 0.25 | T1–T8 |
| P1 | **T10. Rehacer el onboarding.** Cambiar una respuesta y regenerar sin pisar lo que la persona ya editó | 0.5 | T7 |
| P2 | **T11. Lista como texto compartible** (copiar para WhatsApp) | 0.25 | T7 |
| P2 | **T12. Aviso de privacidad** en el flujo de menores (texto legal revisado por ti) | 0.25 | — |

**Carga planeada:** P0 = 6.75 d, P1 = 0.5 d. Compromiso: P0 + T10 = 7.25 d (72.5 %). P2 es lo primero que se recorta.

## Dependencias

- **Fase 0 fusionada con CI verde.** Hoy el job `e2e` está corriendo por primera vez contra Supabase real; si falla, se corrige antes de empezar.
- **Revisión del catálogo (T2).** Yo propongo la lista inicial; necesito que la revises (≈2 h): qué se compra en tianguis, qué en súper, qué falta o sobra para una familia mexicana típica.
- **Decisiones de producto** (ver "Dudas"): acceso del personal de apoyo y día del mandado.
- Nada externo (Stripe, WhatsApp) entra en esta fase.

## Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| La primera lista se siente genérica o equivocada | La persona la ignora y vuelve a capturar todo | Tope de ~30 artículos, tienda asignada según su respuesta, catálogo revisado por ti, y edición de un toque. Medir cuántos artículos se quitan en la beta |
| Cantidades poco creíbles (por ejemplo kilos para dos personas) | Pierde confianza en la primera sesión | Cantidades simples (piezas, kilos enteros o medios) escaladas por persona y redondeadas; pruebas con casos de 1 a 8 personas |
| Datos de menores (edad y nombre) | Riesgo legal y de confianza en México | Guardar solo nombre de pila y año de nacimiento, RLS probada, nada de menores en la vista familiar pública hasta decidirlo en fase 3, y aviso de privacidad (T12) antes de la beta |
| El criterio de 3 minutos depende de una persona real, no de una prueba automática | Declarar cumplido algo que no se midió | La prueba automática verifica que el flujo cabe en el presupuesto (interacciones y tiempo de servidor); el tiempo humano real se mide con el evento de T8 en sesiones contigo y, después, en la beta de la fase 7. Lo reportaré así |
| Abandono a mitad del asistente | Nunca llega a ver la semana | Valores por omisión sensatos, avance visible, guardar al contestar cada pregunta y retomar donde se quedó |
| Regenerar duplica eventos o pisa ediciones | Datos confusos | Generación idempotente marcada como "sugerida"; lo editado por la persona no se toca (T10) |

## Definición de terminado

- [ ] Código revisado y fusionado; tipos, lint y pruebas en verde en CI.
- [ ] Un usuario nuevo llega a la semana armada con el flujo completo, verificado en el navegador a 360 px y con teclado.
- [ ] Prueba de punta a punta: flujo de un usuario nuevo en ≤ 3 minutos con el presupuesto de interacciones definido en T8, y el evento de tiempo registrado.
- [ ] Ningún hogar lee listas, eventos ni respuestas de otro (matriz RLS ampliada).
- [ ] Todo texto visible en `messages/es-MX.json`.
- [ ] Documentación en `docs/` actualizada.

## Fechas clave

| Fecha | Evento |
|---|---|
| 28–30 dic | Cierre de la revisión de la fase 0 y aprobación de este plan |
| 4 ene | Arranque: T1 y T2 (necesito el catálogo revisado a más tardar el 6 ene) |
| 8 ene | Revisión intermedia: generadores con pruebas y asistente navegable |
| 13 ene | Pantalla "Tu primera semana" completa y RLS en verde |
| 14 ene | PR listo para revisión, con evidencia |
| 15 ene | Cierre y resumen de la fase |

## Dudas que cambian lo que se construye

1. **¿El personal de apoyo ve la lista de compras y la semana?** En la fase 0 solo ve su propio registro. Con frecuencia quien hace el mandado es quien ayuda en casa.
   *Propuesta:* el personal de apoyo ve la lista de compras y la semana, pero no ve finanzas ni las respuestas del onboarding. Cambia las políticas de T1.
2. **Edades de los niños.** *Propuesta:* pedir nombre y edad juntos (un renglón por niño) y crear cada uno como integrante sin cuenta, en vez de una pregunta aparte de solo edades. Ahorra pasos y deja la semana con colores desde el principio.
3. **¿Qué día es el mandado?** Preguntas solo el día de planear.
   *Propuesta:* el mandado se agenda el mismo día del plan, por la tarde, y la persona lo mueve con un toque. Si compra en tianguis y súper, se agendan dos mandados.
