# Crítica de diseño · antes del rediseño (dic 2026)

Base: capturas locales de calendario, tareas y lista a 360, 820 y 1366 px, y lectura del código. Pantallas: /plan, /lista, /calendario, /finanzas, /tareas, /hogar.

## Impresión general
Es correcto y accesible, pero parece un formulario largo: casi todo es texto con contorno. No hay una imagen de lo que hace cada módulo y la pantalla no dice dónde mirar primero. La oportunidad grande es pasar de "documento" a "tablero" sin perder la calma.

## Usabilidad
| Hallazgo | Severidad | Recomendación |
|---|---|---|
| Ocho enlaces de texto en una fila (se parte en dos líneas en móvil) | 🔴 | Barra de pestañas abajo en móvil (5 destinos + "Más") y barra lateral con íconos desde laptop |
| El calendario es una lista de siete días; no se ve "cómo está el mes" | 🔴 | Cuadrícula mensual con chips de color por integrante, vista de semana con horas y tocar un día para agregar |
| Finanzas solo cubre pagos recurrentes; no hay ingresos, gastos ni saldo | 🔴 | Resumen mensual con ingresos (verde), gastos (rojo) y saldo, movimientos y presupuesto por categoría |
| Faltan las mascotas | 🟡 | Módulo propio: ficha, vacunas, desparasitación, consultas, medicamentos, peso, veterinario |
| Botones con contorno en todas partes compiten entre sí | 🟡 | Un solo botón de acción (cempasúchil); el resto tonal (relleno suave) |

## Jerarquía visual
- **Qué llama la atención primero:** el título negro; correcto, pero sin contexto visual.
- **Flujo de lectura:** vertical, sin agrupar. Propuesta: tarjetas con ícono, color de módulo y una cifra grande.
- **Énfasis:** los estados importantes (vencido, hecho, ingreso/gasto) solo cambian el color del texto. Propuesta: píldoras e íconos con color + texto (nunca solo color).

## Consistencia
| Elemento | Problema | Recomendación |
|---|---|---|
| Superficies | Mezcla de bordes grises, fondos agua y blancos | Una sola tarjeta: fondo blanco, radio 16 px, sombra suave, sin borde |
| Botones | Cuatro variantes con contorno | Acción (cempasúchil), primario (pino), tonal (agua), discreto (texto) |
| Íconos | Ninguno | Un set de trazo de 1.75 px, mismo tamaño y esquinas redondeadas |

## Accesibilidad
- **Contraste:** los tonos de texto sobre papel/agua pasan AA; rojo y verde de dinero usan `jamaica-texto` y `nopal-texto` (AA) y siempre llevan signo (+/−) y etiqueta, no solo color.
- **Objetivos táctiles:** 44 px mínimo; se mantiene en pestañas y botones.
- **Lectura:** cuerpo 17 px; sin cambios.

## Qué funciona bien
- Paleta pino/cempasúchil/papel con identidad propia.
- Tipografía Bricolage + Instrument Sans.
- Textos claros y consistentes, foco visible, sin desbordes de 360 a 1920 px.

## Prioridades
1. **Navegación e íconos** (barra inferior/lateral + set de íconos + tarjetas): mejora todas las pantallas a la vez.
2. **Calendario mensual y semanal** tipo Google/Apple.
3. **Finanzas con presupuesto** y **Mascotas**, con gráficos SVG propios (dona y barras), sin dependencias.
