# Notificaciones (campana)

- **Qué hace**: una campana con el número de avisos sin leer y un panel que concentra lo que requiere atención: pagos vencidos, de hoy o por vencer (según los días de aviso de cada pago), cuidados de mascotas (vencidos, de hoy o de los próximos 7 días), tareas de hoy o atrasadas, eventos de hoy y de mañana, y presupuesto al 80 % o excedido.
- **Cómo funciona**: `src/lib/notificaciones/build.ts` calcula los avisos (lógica pura, `tests/notificaciones-build.test.ts`); `data.ts` los carga con los permisos de la persona; `src/components/Campana.tsx` los muestra. Lo leído se guarda en `notification_reads` por persona (`tests/rls/notificaciones.test.ts`). La clave de cada aviso incluye la fecha o el estado, así que uno nuevo vuelve a aparecer sin leer.
- **Dónde está**: junto al nombre de la app en laptop y arriba a la derecha en teléfono, en todas las pantallas del hogar.
- **Fuera por ahora**: avisos del sistema operativo (push) con la app cerrada, que requieren service worker y claves VAPID; avisos por correo ya existen para el plan del domingo (`AjustesAvisos`).
