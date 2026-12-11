# Avisos y racha (fase 3)

## Enlace de solo lectura
- La administración lo crea al enviar el primer plan; se ve y copia en el paso 3 de `/plan`.
- `/p/[token]`: sin sesión, `noindex`, sin referrer, límite de 60 consultas por minuto por IP (en memoria, por instancia).
- Solo el hash del token (sha256) se usa para buscar; una copia cifrada (AES-256-GCM, `APP_SECRET`) permite que el administrador lo vuelva a ver. Crear otro enlace desactiva el anterior.
- Muestra el **último plan enviado**. Los nombres de menores (integrantes con año de nacimiento que los hace menores de 18) se cambian por "un peque" salvo que el administrador lo active. Si no hay versión pública guardada, el enlace no muestra nada: nunca cae a la versión completa.

## Resumen del lunes y envío automático
- `GET /api/cron/avisos` con `Authorization: Bearer $CRON_SECRET`, cada ~15 minutos (un servicio cron de Railway que lo llame).
- Resumen del lunes: lunes desde las 8:00 (hora del hogar), solo si el hogar ya envió algún plan y la semana tiene eventos.
- Envío automático: domingo desde las 20:00, **apagado por omisión**; solo si no se envió esa semana y la lista existe y no está vacía.
- Cada aviso se "reclama" en `notification_log` (único por hogar, tipo y semana). Si nadie lo recibió, el reclamo se libera y se reintenta.
- Limitación conocida: si el plan automático se guarda pero ningún correo sale, el plan queda registrado y no se reintenta; el administrador puede enviarlo a mano.
- Limitación conocida: la corrida recorre todos los hogares; con miles habrá que paginar.
- Variables: `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `APP_SECRET`; `CRON_ALLOW_NOW=true` solo en pruebas.

## Racha
`src/lib/ritual/streak.ts`: "plan enviado en X de las últimas 4 semanas" y semanas seguidas; meta = 3 de 4. Se muestra en positivo (sin saltos de semana ni castigos).

## WhatsApp
Ver `docs/whatsapp.md`: sin verificar, sin integración.
