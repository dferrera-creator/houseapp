# Mascotas

- **Qué hace**: ficha por mascota (especie, raza, sexo, nacimiento, color, esterilización, microchip, veterinario con teléfono, alimentación, notas), historial de cuidados (vacuna, desparasitación, consulta, medicamento, peso, baño o estética, otro), próximos cuidados con estado Vencido / Pronto (≤ 14 días) / Más adelante y gráfica de peso (desde dos pesajes).
- **Datos**: `pets` y `pet_records` (migración `20270415001000_mascotas.sql`). Un nuevo registro de la misma clase y nombre reemplaza el aviso anterior (ver `upcomingCare`).
- **Permisos**: todos los del hogar leen (incluido el personal de apoyo, solo lectura); administrador e integrante escriben. Pruebas: `tests/rls/mascotas.test.ts`.
- **Lógica**: `src/lib/mascotas/care.ts` (`tests/mascotas-care.test.ts`). Pantallas: `/mascotas` y `/mascotas/[id]`. E2E: `tests/e2e/mascotas.spec.ts`.
- **Fuera por ahora**: fotos, cuidados dentro del plan del domingo y correo, gasto automático al registrar costo de consulta.
