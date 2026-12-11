# Fase 4 · Finanzas ligera

**Meta del sprint:** la familia sabe qué servicios y pagos recurrentes vencen en los próximos días sin capturar un solo gasto, y los vencimientos de la semana aparecen en el plan del domingo.

**Fechas:** lunes 15 feb – viernes 26 feb 2027 (10 días hábiles). Se ejecuta junto con la fase 5.
**Equipo:** una persona (decisiones, revisión) + Claude Code (construcción).

## Capacidad

| Quién | Días disponibles | Asignación | Notas |
|---|---|---|---|
| Persona | 10 de 10 | ~1 h/día de revisión | Revisa el catálogo de ejemplos de servicios |
| Claude Code | 10 de 10 | 10 días ideales | Construcción, pruebas y docs |
| **Plan** | | **3.5 días ideales (35 %)** | Comparte sprint con la fase 5; margen amplio |

## Backlog

| Prioridad | Tarea | Est. | Depende de |
|---|---|---|---|
| P0 | **T1. Modelo de datos.** `recurring_bills` (nombre, monto aproximado opcional, frecuencia mensual/bimestral/anual, día de vencimiento, aviso con N días de anticipación, activo) y `bill_payments` (un pago marcado por periodo). RLS: solo administración e integrantes; el personal de apoyo no ve dinero | 0.5 | Fase 3 |
| P0 | **T2. Lógica de vencimientos.** Función pura: próxima fecha de vencimiento, estado (vencido, esta semana, próximo, pagado), ajuste de días 29–31 a fin de mes. Pruebas de límites | 0.5 | T1 |
| P0 | **T3. Pantalla `/finanzas`.** Lista de próximos 30 días, "Marcar pagado", alta/edición/baja, total mensual aproximado. Sin presupuestos, sin captura de gastos, sin bancos | 1.0 | T2 |
| P0 | **T4. Vencimientos en el plan.** Los vencimientos de la semana entran en la instantánea, el correo y la vista pública (sin montos en el enlace público) | 0.5 | T2 |
| P1 | **T5. Catálogo de sugerencias** (luz, agua, gas, internet, teléfono, renta, colegiatura, Netflix…) como atajo de alta | 0.25 | T3 |
| P0 | **T6. Pruebas y docs.** RLS con mutación, e2e a 360 px, `docs/finanzas.md`, `docs/permisos.md` | 0.75 | T1–T4 |

## Dependencias
- Fase 3 (instantánea del plan, enlace público).

## Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Se vuelve un registro de gastos | Rompe la promesa de no capturar todo | Sin campo de gasto variable; solo servicios recurrentes |
| El monto del enlace público expone dinero | Privacidad | La vista pública solo muestra nombre y fecha |
| Día 31 en meses cortos | Fecha equivocada | Ajuste a fin de mes con pruebas |

## Definición de hecho
- [ ] Código revisado y mezclado, pruebas pasando, sin errores de tipos
- [ ] Pantallas a 360 px y con teclado
- [ ] Ningún hogar lee datos de otro (probado)
- [ ] Docs breves en `docs/`

## Fechas clave
| Fecha | Evento |
|---|---|
| 15 feb | Inicio |
| 19 feb | Revisión intermedia |
| 26 feb | Cierre y demo |

## Dudas (con propuesta)
1. ¿El personal de apoyo ve finanzas? **Propuesta: no.**
2. ¿Moneda? **Propuesta: solo MXN.**
3. ¿Avisos por correo de vencimientos? **Propuesta: solo dentro del plan y el resumen del lunes; no correos aparte.**
