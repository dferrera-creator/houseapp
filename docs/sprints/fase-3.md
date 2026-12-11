# Fase 3 · Avisos y racha

**Meta del sprint:** la familia ve el plan sin instalar nada (enlace de solo lectura), el administrador recibe el resumen del lunes y ve su racha, y el plan puede salir solo si él no lo envía; además queda medido cuánto cuesta y qué límites tiene WhatsApp antes de integrarlo.

**Fechas:** lunes 1 feb 2027 – viernes 12 feb 2027 (10 días hábiles). Se asume la fase 2 cerrada el 29 ene.
**Equipo:** una persona (decisiones, cuenta de Meta para la prueba, revisión) + Claude Code (construcción).

## Capacidad

| Quién | Días disponibles | Asignación | Notas |
|---|---|---|---|
| Persona | 10 de 10 | ~1 h/día de revisión + 1 h para la prueba de WhatsApp | Necesita acceso a una cuenta de Meta Business para la prueba real |
| Claude Code | 10 de 10 | 10 días ideales | Construcción, pruebas y docs |
| **Plan** | | **7 días ideales (70 %)** | Margen de 3 días para el despliegue, correcciones de la fase 2 y la revisión |

Estimaciones en días ideales (d).

## Backlog

| Prioridad | Tarea | Est. | Depende de |
|---|---|---|---|
| P0 | **T1. Modelo de datos.** `share_links` (token guardado con hash, revocable, con opción "mostrar nombres de niños"), `notification_settings` (envío automático, resumen del lunes), `notification_log` (una fila por hogar, tipo y semana: evita avisos repetidos), función `get_shared_plan(token)` para visitantes sin cuenta. RLS y matriz de permisos ampliada | 0.75 | Fase 2 |
| P0 | **T2. Enlace de solo lectura.** Página `/p/[token]` sin inicio de sesión, pensada para móvil: lista por tienda y semana del último plan enviado, sin buscadores (`noindex`) y con límite de consultas. El administrador copia, revoca o genera uno nuevo | 1.0 | T1 |
| P0 | **T3. El correo del plan incluye el enlace.** Botón "Ver el plan" en el correo de "Enviar plan"; el aviso "Plan enviado" muestra el enlace para compartirlo por WhatsApp a mano | 0.25 | T2 |
| P0 | **T4. Resumen del lunes.** Correo a las 8:00 (hora del hogar) con los eventos de la semana y lo que quedó pendiente de la lista. Punto de entrada `/api/cron/avisos` protegido con `CRON_SECRET`, que corre cada 15 minutos, idempotente gracias a `notification_log` | 1.0 | T1 |
| P0 | **T5. Racha.** Función pura (semanas de lunes a domingo en la zona del hogar) con "semanas enviadas de las últimas 4" y racha actual. Se muestra en `/plan` con texto positivo, sin culpa. Pruebas de casos límite (cambio de año, semanas vacías) | 0.75 | Fase 2 |
| P0 | **T6. Envío automático.** Si el administrador lo activó y no envió el plan antes del domingo a las 20:00, sale solo con lo que haya en la lista y el calendario; nunca con la lista vacía. Mismo punto de entrada que T4 | 1.0 | T3, T4 |
| P0 | **T7. Prueba de costos y límites de WhatsApp.** Documento `docs/whatsapp.md` con costo por mensaje de plantilla en México, ventana de 24 horas, aprobación de plantillas, requisitos de consentimiento y límites de envío, y el costo mensual por hogar frente a MXN 79–119. Si hay cuenta de Meta, un envío de prueba real. **Solo reporte: no se integra sin tu visto bueno** | 0.75 | Cuenta de Meta (para la prueba real) |
| P0 | **T8. Medición y prueba.** Eventos `share_link_opened`, `auto_plan_sent`, `monday_summary_sent`; consulta de la métrica central (% de hogares que envían ≥3 de 4 semanas). Prueba e2e a 360 px: enviar plan, abrir el enlace sin sesión, revocarlo | 0.5 | T2–T6 |
| P0 | **T9. Documentación.** `docs/avisos.md` y actualización de `docs/permisos.md` | 0.25 | T1–T8 |
| P1 | **T10. Resumen del lunes por integrante** (cada quien ve solo sus eventos) | 0.75 | T4 |
| P2 | **T11. Imagen del plan para compartir** | 0.5 | T2 |

**Carga planeada:** P0 = 6.25 d, P1 = 0.75 d. Compromiso: P0 + T10 = 7.0 d (70 %). P2 es lo primero que se recorta.

## Dependencias

- **Correo y dirección públicos.** El enlace y los avisos necesitan una URL real (`NEXT_PUBLIC_APP_URL`) y SMTP de producción. Ver el plan de migración a Railway (`docs/sprints/migracion-railway.md`) o la ruta rápida con Supabase.
- **Ejecutor de tareas programadas** (T4, T6): un servicio cron de Railway que llame a `/api/cron/avisos` cada 15 minutos con `CRON_SECRET`.
- **Cuenta de Meta Business** (T7), solo para el envío de prueba; el resto del reporte sale sin ella.
- Nada de Stripe en esta fase.

## Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| El enlace público se reenvía y lo ve quien no debe | Fuga de datos de la familia, incluidos niños | Token largo guardado con hash, revocable, `noindex`, límite de consultas, solo la última versión enviada, nombres de niños ocultos por defecto |
| Se envía un aviso dos veces (cron que corre dos veces) | Correos repetidos, pérdida de confianza | `notification_log` con restricción única por hogar, tipo y semana; prueba de doble ejecución |
| Envío automático con datos que la persona no revisó | Plan equivocado a la familia | Opt-in, nunca con la lista vacía, correo que dice que salió automático y cómo cambiarlo |
| La racha genera culpa o abandono | Menos uso | Lenguaje positivo, "X de las últimas 4 semanas" como dato principal, sin mensajes de pérdida |
| Zona horaria y cambio de semana mal calculados | Aviso a deshoras o semana equivocada | Todo en la zona del hogar, funciones puras con pruebas de casos límite |
| WhatsApp cuesta o limita más de lo que soporta el precio | Inviable en la V1 | T7 se hace antes de integrar y lo reporto con números; la beta sigue con correo |
| El criterio de medición se queda en datos sin lectura | No se sabe si funciona | T8 deja la consulta de la métrica central lista para la fase 7 |

## Definición de terminado

- [ ] Código revisado y fusionado; tipos, lint y pruebas en verde en CI.
- [ ] Una persona sin cuenta abre el enlace en el móvil (360 px) y ve el plan; revocarlo lo deja sin acceso.
- [ ] El resumen del lunes y el envío automático salen una sola vez por semana, probado con doble ejecución.
- [ ] La racha se calcula bien en casos límite (pruebas).
- [ ] Ningún hogar lee datos de otro ni de enlaces ajenos (matriz RLS ampliada).
- [ ] Todo texto visible en `messages/es-MX.json`.
- [ ] `docs/whatsapp.md` entregado con costos y límites, sin integrar.
- [ ] Documentación en `docs/` actualizada.

## Fechas clave

| Fecha | Evento |
|---|---|
| 29 ene–1 feb | Cierre de la fase 2 y aprobación de este plan |
| 1 feb | Arranque: T1, T2 y T5 |
| 5 feb | Revisión intermedia: enlace y racha funcionando |
| 10 feb | Resumen del lunes, envío automático y reporte de WhatsApp |
| 11 feb | PR listo para revisión, con evidencia |
| 12 feb | Cierre y resumen de la fase |

## Dudas que cambian lo que se construye

1. **¿El enlace muestra los nombres de los niños?** *Propuesta:* oculto por defecto (aparecen con su color y sin nombre); el administrador puede activarlo. Cierra el pendiente de privacidad de la fase 1.
2. **¿El enlace muestra el plan enviado o datos en vivo?** *Propuesta:* el último plan enviado, con la fecha ("Enviado el domingo 7 de febrero"). Es más simple y expone menos.
3. **¿El envío automático viene activado?** *Propuesta:* apagado. Se ofrece después del primer envío manual, con el texto claro de qué hará.
4. **¿Qué es la racha?** *Propuesta:* semanas seguidas con plan enviado, con "X de las últimas 4 semanas" como dato principal (es la métrica central). Sin "semana libre" en la V1.
5. **¿Dónde corre el cron?** *Propuesta:* servicio cron de Railway que llama a `/api/cron/avisos`. Si prefieres otro, el punto de entrada es el mismo.
6. **¿Hacemos la prueba real de WhatsApp?** *Propuesta:* sí, si tienes una cuenta de Meta Business a mano (≈1 h tuya); si no, queda como reporte con la documentación oficial y los números, sin envío real.
