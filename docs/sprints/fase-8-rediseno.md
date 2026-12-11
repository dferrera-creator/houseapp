# Fase 8 · Rediseño, presupuesto y mascotas

**Meta del sprint:** la app se siente simple y visual (estilo Apple), el calendario se parece al de Google/Notion/Apple, Finanzas registra ingresos y gastos con saldo y presupuesto, y las mascotas tienen su módulo.

**Fechas:** 14 dic 2026 – 8 ene 2027 (referencia). **Equipo:** una persona (revisión) + Claude Code.

## Capacidad
| Quién | Días | Asignación |
|---|---|---|
| Claude Code | 10 | 10 días ideales |
| **Plan** | | **7 días ideales (70 %)** |

## Backlog
| Prioridad | Tarea | Est. |
|---|---|---|
| P0 | **T1. Sistema visual:** íconos SVG, tarjetas, botones tonales, tintes por módulo, navegación inferior (móvil) y lateral (laptop) | 1.5 |
| P0 | **T2. Calendario:** vista de mes (cuadrícula con chips), vista de semana con horas, navegación y alta al tocar un día | 1.5 |
| P0 | **T3. Presupuesto:** movimientos (ingreso/gasto), resumen mensual con ingresos en verde, gastos en rojo y saldo, dona por categoría, presupuesto por categoría | 2.0 |
| P0 | **T4. Mascotas:** fichas, historial de salud (vacunas, desparasitación, consultas, medicamentos, peso), próximos cuidados, veterinario | 2.0 |
| P0 | **T5. Pruebas, copy y docs:** RLS con mutación, unitarias, e2e en móvil y laptop, revisión de textos | 1.0 |
| P1 | Cuidados de mascotas en el plan semanal | 0.5 |
| P2 | Gasto de una consulta como movimiento automático | 0.25 |

## Riesgos
| Riesgo | Mitigación |
|---|---|
| Rediseño rompe pruebas e2e por el menú nuevo | Ayudante de navegación común en las pruebas |
| Finanzas crece hacia "capturar todo" | Todo es opcional; la pantalla de inicio sigue siendo el plan semanal |
| Datos sensibles (dinero) | Personal de apoyo sin acceso; RLS con pruebas |

## Definición de hecho
- [ ] Pruebas verdes (unitarias, RLS, e2e 360 px y laptop), tipos y lint limpios
- [ ] Aislamiento por hogar probado en tablas nuevas
- [ ] Docs breves

## Dudas con propuesta
1. ¿Moneda? **Solo MXN.** 2. ¿Fotos de mascotas? **Fuera de esta fase (requiere almacenamiento); ícono por especie.** 3. ¿Presupuesto de V1 estaba fuera de alcance? **Se retoma por tu petición, opcional y sin conexión bancaria.**
