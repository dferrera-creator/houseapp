# Fase 0 · Fundaciones

**Meta del sprint:** un administrador crea su hogar e invita a un integrante, y ningún hogar puede leer datos de otro (probado en CI).

**Fechas:** lunes 14 dic 2026 – miércoles 23 dic 2026 (8 días hábiles; 24 y 25 dic fuera).
**Equipo:** una persona (producto, revisión y fusión) + Claude Code (construcción).

## Capacidad

| Quién | Días disponibles | Asignación | Notas |
|---|---|---|---|
| Persona | 8 de 8 | ~1 h/día de revisión | Crear cuentas de Supabase y GitHub Actions; revisar el PR |
| Claude Code | 8 de 8 | 8 días ideales | Construcción, pruebas y docs |
| **Plan** | | **6.25 días ideales (78 %)** | Margen de 1.75 días para imprevistos y correcciones de revisión |

Estimaciones en días ideales (d).

## Backlog

| Prioridad | Tarea | Est. | Depende de |
|---|---|---|---|
| P0 | **T1. Repositorio.** Next.js (App Router) + TypeScript estricto + Tailwind + ESLint/Prettier, pnpm, estructura de carpetas, README | 0.5 | — |
| P0 | **T2. CI.** GitHub Actions: tipos, lint, Vitest, Playwright y pruebas de RLS contra Supabase local (`supabase start`) | 0.5 | T1 |
| P0 | **T3. Traducciones.** `next-intl` con `messages/es-MX.json`; regla de lint que falla si hay texto visible fuera del archivo | 0.25 | T1 |
| P0 | **T4. Tokens de diseño.** Paleta como variables CSS y tokens de Tailwind, tipografía autoalojada (Bricolage Grotesque, Instrument Sans) con escala, medida de línea ≤ 75 caracteres, foco visible, `prefers-reduced-motion`. Prueba de contraste AA en Vitest para cada par texto/fondo permitido | 0.5 | T1 |
| P0 | **T5. Componentes base accesibles.** Botón (acción, primario, secundario, discreto), campo de texto con error, selector, casilla, aviso en línea, toast, diálogo. Navegables con teclado, probados a 360 px | 1.0 | T3, T4 |
| P0 | **T6. Modelo de datos.** Migraciones: `households`, `household_members` (rol: `admin`, `member`, `staff`), `invitations` (token con hash, caducidad, un solo uso), zona horaria del hogar (`America/Mexico_City` por defecto) | 0.5 | T1 |
| P0 | **T7. RLS y pruebas de permisos.** Políticas por tabla y funciones auxiliares (`is_member_of`, `has_role`). Matriz probada: 2 hogares × 3 roles × leer/crear/editar/borrar, más usuario anónimo e invitación caducada o reutilizada | 1.0 | T6 |
| P0 | **T8. Autenticación.** Supabase Auth sin contraseña: enlace mágico más código de 6 dígitos (el enlace en el celular suele abrir otro navegador). Sesión con cookies en SSR | 0.75 | T1, T6 |
| P0 | **T9. Flujo crear hogar e invitar.** Crear hogar → invitar integrante por correo o con "Copiar enlace" para mandarlo por WhatsApp → aceptar invitación → ver el hogar con su rol. Prueba Playwright de punta a punta | 0.75 | T5, T7, T8 |
| P0 | **T10. Documentación.** `docs/arquitectura.md`, `docs/permisos.md` (matriz de roles), `docs/diseno/tokens.md` | 0.25 | T4, T7 |
| P1 | **T11. Tablero de marca.** Lámina PNG con paleta, reglas de uso y pares de contraste (skill canvas-design) en `docs/brand/` | 0.25 | T4 |
| P1 | **T12. Catálogo de componentes.** Página interna `/dev/componentes` (solo en desarrollo) para revisar estados y foco | 0.25 | T5 |
| P2 | **T13. Despliegue de vista previa.** Vercel + proyecto Supabase en la nube por PR | 0.25 | Cuentas (ver dependencias) |
| P2 | **T14. Registro de errores.** Sentry o equivalente | 0.25 | T13 |

**Carga planeada:** P0 = 6.0 d, P1 = 0.5 d. Compromiso: P0 + T11 = 6.25 d (78 %). T12 entra solo si sobra margen; P2 es lo primero que se recorta.

## Dependencias

- **Persona:** activar GitHub Actions en el repositorio; crear proyecto de Supabase en la nube solo si se aprueba T13 (para el resto basta Supabase local).
- **Decisión pendiente** sobre si el integrante invitado tiene cuenta (ver "Dudas"); afecta T6, T7 y T9.
- El documento de referencia de formatos de la organización (Google Drive) no se pudo abrir desde esta sesión; los documentos siguen el formato de este prompt hasta tener acceso.

## Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| En el contenedor de desarrollo no corre Docker, así que `supabase start` no funciona aquí | No se pueden correr pruebas de RLS localmente | Postgres local con un esquema `auth` simulado (`auth.uid()` lee `request.jwt.claims`) para iterar; la fuente de verdad es CI con Supabase real en Docker |
| Una política RLS mal escrita filtra datos entre hogares | Falla la promesa central de privacidad | Matriz de pruebas generada (todas las combinaciones), RLS activado por defecto en cada tabla nueva y una prueba que falla si una tabla de `public` no tiene RLS |
| Recursión de políticas (`household_members` se consulta a sí misma) | Errores o consultas lentas | Funciones `security definer` con `search_path` fijo, cubiertas por pruebas |
| Correos de Supabase con límite bajo de envío | Invitaciones que no llegan | Servidor de correo local en desarrollo; "Copiar enlace" como camino principal; proveedor SMTP se decide en fase 3 |
| Colores de integrantes por debajo de AA como texto | Incumplir contraste | Usarlos solo como relleno o marcador, con el nombre en tinta al lado (ver "Dudas") |
| Fechas de fin de año | Menos horas de revisión | Fin el 23 dic; PR listo para revisión el 22 dic |

## Definición de terminado

- [ ] Código revisado y fusionado; tipos, lint y pruebas en verde en CI.
- [ ] Pruebas de permisos (T7) pasan: ningún hogar lee, crea, edita ni borra datos de otro; `staff` no ve lo que no le toca.
- [ ] Flujo crear hogar → invitar → aceptar probado con Playwright y verificado a mano en el navegador a 360 px y con teclado.
- [ ] Todo texto visible sale de `messages/es-MX.json`.
- [ ] Pares de color con contraste AA verificados por prueba.
- [ ] Documentación breve en `docs/`.

## Fechas clave

| Fecha | Evento |
|---|---|
| 14 dic | Arranque: T1–T4 |
| 16 dic | Revisión intermedia: tokens, componentes y modelo de datos |
| 18 dic | RLS y pruebas de permisos en verde en CI |
| 22 dic | PR completo para revisión, con evidencia |
| 23 dic | Cierre y resumen de la fase |

## Dudas que cambian lo que se construye

1. **¿El integrante invitado tiene cuenta?** El producto dice que los demás "no instalan nada", pero la fase 0 pide invitar y probar roles.
   *Propuesta:* los integrantes y el personal de apoyo existen como registros del hogar aunque nunca entren. La invitación de la fase 0 es opcional y da acceso con enlace mágico (útil para la pareja). La vista sin cuenta por enlace seguro llega en la fase 3.
2. **Colores de integrantes.** Contra papel van de 3.1:1 a 4.4:1; ninguno llega a 4.5:1 como texto.
   *Propuesta:* usarlos solo como relleno de bloques y puntos, siempre con el nombre en tinta; si un bloque lleva texto encima, usar tinta sobre #D9663B y #2A9D8F (≥ 4.7:1) y una variante 15 % más oscura con texto blanco para los otros cuatro.
3. **Revisión y fusión.** Solo puedo empujar a la rama `claude/blissful-keller-4lqbnf`.
   *Propuesta:* un PR por fase hacia `main`; tú revisas y fusionas.
