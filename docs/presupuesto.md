# Presupuesto (Finanzas)

- **Qué hace**: registrar ingresos y gastos del mes, ver el total (ingresos en verde, gastos en rojo, saldo), gastos por categoría en una dona y un límite mensual opcional por categoría de gasto.
- **Datos**: `transactions` (kind `income|expense`, `amount_cents > 0`, categoría según el tipo, `occurred_on`, nota) y `budgets` (límite por categoría de gasto y hogar). Migración `20270401000900_presupuesto.sql`.
- **Permisos**: administrador e integrante leen y escriben; el personal de apoyo no ve nada (RLS). Quien registra queda en `created_by` (no se puede falsificar). Pruebas: `tests/rls/presupuesto.test.ts`.
- **Lógica**: `src/lib/presupuesto/summary.ts` (totales, estado del presupuesto: ok / cerca ≥ 80 % / excedido). Pruebas: `tests/presupuesto-summary.test.ts`.
- **Pantalla**: `/finanzas?vista=resumen|movimientos|pagos&mes=AAAA-MM`.
- **Fuera por ahora**: importar estados de cuenta, cuentas bancarias, ingresos recurrentes, exportar.
