# Tokens de diseño

Fuente: `src/styles/tokens.ts` (valores) y `src/app/globals.css` (variables CSS y tokens de Tailwind). Una prueba (`tests/design-tokens.test.ts`) verifica que coincidan y que cada par de colores permitido cumpla contraste AA (4.5:1).

## Paleta

| Token | Hex | Uso |
|---|---|---|
| `pino` | #0F4C45 | Primario: botones, títulos de marca, foco |
| `cempasuchil` | #F5A524 | Acción: **un solo botón por pantalla**, texto tinta; nunca fondo grande |
| `papel` | #F7F9F7 | Fondo (60 %) |
| `agua` | #DDEFEA | Superficies (30 %) |
| `tinta` | #14201E | Texto |
| `niebla` | #5A6B68 | Texto de apoyo |
| `jamaica` | #C8394A | Alerta (texto sobre `papel`) |
| `nopal` | #1F7A52 | Éxito (texto sobre `papel`) |
| `jamaica-texto` | #A82E3E | Alerta como texto sobre `agua` (el base queda en 4.25:1) |
| `nopal-texto` | #1A6B47 | Éxito como texto sobre `agua` (el base queda en 4.44:1) |

## Colores de integrantes

Ninguno de los seis llega a 4.5:1 como texto sobre `papel`. Regla: **`integrante-N`** solo para puntos, bordes y marcas (≥ 3:1), siempre con el nombre en `tinta` al lado; **`integrante-N-relleno`** (versión más oscura) para bloques con texto blanco (≥ 4.5:1).

## Tipografía

Bricolage Grotesque (títulos) e Instrument Sans (texto), autoalojadas con `@fontsource-variable`. Escala: `ayuda` 13 px · `cuerpo` 17 px · `destacado` 21 px · `titulo-3` 24 px · `titulo-2` 31 px · `titulo-1` fluido 36–56 px. Los párrafos se limitan a `66ch` (menos de 80 caracteres por línea).

## Movimiento y foco

El movimiento responde solo a acciones de la persona; `prefers-reduced-motion` lo elimina. El foco con teclado es un contorno de 3 px en `pino` (en `papel` sobre fondos `pino`, con la clase `sobre-pino`).

## Componentes base (`src/components/ui`)

`Button` (`accion`, `primario`, `secundario`, `discreto`), `TextField`, `Select`, `Checkbox`, `Notice`, `ToastProvider`/`useToast`, `Dialog` (sobre `<dialog>` nativo). Etiquetas siempre visibles, errores asociados con `aria-describedby`, objetivos táctiles de 44 px.

## Textos

Verbos claros, mayúsculas de oración y el mismo nombre para la misma acción en todo el flujo ("Crear enlace" → "Copiar enlace"). Los errores dicen qué pasó y cómo arreglarlo, sin disculpas.
