# WhatsApp Business: informe de costo y límites (sin integración)

**Estado: sin verificar.** Esta sesión no puede abrir las páginas oficiales de Meta
(`developers.facebook.com` y `business.whatsapp.com` están fuera de la red permitida), así que
este documento **no trae precios ni límites**. No se pusieron cifras de memoria: cambian seguido
y una cifra equivocada llevaría a una mala decisión. No se integró nada.

## Qué necesitamos saber y de dónde sacarlo

| Pregunta | Dónde se confirma | Por qué importa |
|---|---|---|
| Precio por mensaje de plantilla en México, por categoría (marketing, utilidad, autenticación) y vigencia | Página de precios de la plataforma, tarifas por país | Define el costo mensual por hogar |
| Si los mensajes de utilidad son gratis dentro de la ventana de 24 h | Misma página | El plan semanal es un mensaje iniciado por nosotros, casi siempre fuera de la ventana |
| Categoría que Meta asignaría al "plan de la semana" (¿utilidad o marketing?) | Guías de plantillas | Puede multiplicar el costo |
| Tope de contactos únicos iniciados por la empresa cada 24 h y cómo subir | Límites de mensajería | Un domingo a las 8 p. m. concentra todos los envíos |
| Requisitos: verificación de empresa, número dedicado, nombre visible, aprobación de plantillas | Documentación de Cloud API | Tiempo y trámites antes de poder probar |
| Consentimiento (opt-in) por persona | Política de uso | Cada integrante tendría que aceptar recibir mensajes; hoy solo el administrador tiene cuenta |

## Cálculo que se hace al tener el precio

Mensajes por hogar al mes ≈ semanas (4.3) × plantillas por semana (2: plan y resumen) × personas con teléfono (2 a 5).
Eso da entre **17 y 43 mensajes por hogar al mes**. Costo = ese número × precio por mensaje de la categoría
que aplique. Se compara contra el precio de suscripción previsto (MXN 79 o 119 al mes): si el costo de
WhatsApp pasa de ~10 % del precio, el canal no es viable como incluido en el plan.

## Riesgos ya identificados (no dependen de las cifras)

- **Opt-in por persona**: hoy guardamos correos, no teléfonos ni consentimiento. Habría que agregarlos con consentimiento explícito.
- **Pico de domingo 8 p. m.** contra el límite de contactos únicos por día.
- **Plantillas**: el contenido varía cada semana; solo se puede variar lo que va en variables. Una lista larga no cabe en una plantilla, por eso conviene enviar el enlace de solo lectura (`/p/[token]`), que ya existe.
- **Calidad del número**: bloqueos por parte de las personas bajan los límites.

## Qué hace falta para cerrar este informe

Una de dos: (a) que se permitan esos dos dominios en la red de la sesión y se vuelve a leer; o
(b) que alguien pegue el texto de las tablas de precios para México y los límites. La prueba real
con un número solo se hará si hay cuenta de Meta Business y con aprobación explícita.

**Recomendación para el MVP:** seguir con correo + enlace de solo lectura. No bloquea nada de la fase 3.
