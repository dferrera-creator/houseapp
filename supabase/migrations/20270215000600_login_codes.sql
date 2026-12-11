-- Códigos de acceso de un solo uso (reemplazan al inicio de sesión de Supabase Auth).
-- Solo los toca el servidor de la app con el usuario dueño de la base; ningún rol de la API los ve.
create table public.login_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null check (char_length(email) <= 254 and email = lower(email)),
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  attempts int not null default 0,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index login_codes_email_idx on public.login_codes (email, created_at desc);

alter table public.login_codes enable row level security;
revoke all on public.login_codes from anon, authenticated, service_role;
