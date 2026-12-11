# Finanzas ligera (fase 4)

Solo **pagos recurrentes**: luz, agua, gas, internet, renta, colegiatura. No hay captura de gastos, presupuestos, división de cuentas ni conexión con bancos.

## Qué hace
- `/finanzas`: lista de vencimientos (30 días atrás sin pagar hasta 30 adelante), "Marcar pagado" / "Deshacer", alta, edición y baja. Total mensual aproximado (bimestral ÷ 2, anual ÷ 12); los recibos sin monto no se suman y se avisa.
- Frecuencias: cada mes, cada dos meses, una vez al año (con mes de referencia). El día 29–31 se ajusta al último día del mes.
- Atajos de nombre (luz, agua, gas, internet, teléfono, renta, colegiatura, streaming). Texto en `messages/es-MX.json`, namespace `finance`.
- Los pagos pendientes de la semana entran al plan (correo, enlace de solo lectura, envío automático y resumen del lunes) **con nombre y fecha, sin monto**. El nombre de un menor dentro del texto se reemplaza en la versión pública.

## Código
- `src/lib/finanzas/due.ts`: lógica pura (fechas, estado, totales). `data.ts`: carga para el plan.
- `src/app/finanzas/`: pantalla, acciones de servidor, diálogos.
- Migración `20270301000700_finanzas.sql`; permisos en `docs/permisos.md`.

## Límites conocidos
- Solo MXN. Los centavos se guardan como entero.
- `remind_days` (aviso con anticipación) se guarda, pero **todavía no dispara avisos por separado**: los vencimientos viajan dentro del plan del domingo. Un aviso propio queda para una fase posterior.
- Un pago vencido hace más de 30 días sin pagar deja de mostrarse.
- Desmarcar un pago es posible para cualquier integrante.
- Los nombres de pagos llegan por correo a quien reciba el plan, incluido el personal de apoyo con correo registrado (decisión abierta en `docs/permisos.md`).
