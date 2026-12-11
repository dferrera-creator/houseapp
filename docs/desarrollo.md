# Desarrollo local

```bash
pnpm install
cp .env.example .env.local   # completa con los valores de `supabase status`
pnpm exec supabase start     # requiere Docker
pnpm dev
```

- Correos de desarrollo (códigos de entrada): Mailpit en http://127.0.0.1:54324.
- `pnpm test` (lógica y componentes), `pnpm test:rls` (permisos; necesita un Postgres, ver `docs/permisos.md`), `pnpm build && pnpm test:e2e` (flujos; necesita Supabase local y `MAILPIT_URL` si no usas el puerto por defecto).
- En contenedores con un Chromium preinstalado, `PW_CHROMIUM_PATH=/ruta/a/chrome pnpm test:e2e`.
