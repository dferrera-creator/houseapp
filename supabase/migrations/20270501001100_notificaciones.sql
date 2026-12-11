-- Fase 9: notificaciones. Los avisos se calculan al vuelo con los datos del hogar (recibos, tareas,
-- cuidados de mascotas, eventos, presupuesto); aquí solo se guarda qué avisos ya leyó cada persona.
-- La clave del aviso incluye la fecha o el estado, así que un aviso nuevo vuelve a aparecer sin leer.

create table public.notification_reads (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (char_length(key) between 1 and 160),
  read_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.notification_reads enable row level security;
revoke all on public.notification_reads from anon, authenticated;
grant select, delete on public.notification_reads to authenticated;
grant insert (key) on public.notification_reads to authenticated;

create policy notification_reads_select on public.notification_reads for select to authenticated using (user_id = auth.uid());
create policy notification_reads_insert on public.notification_reads for insert to authenticated with check (user_id = auth.uid());
create policy notification_reads_delete on public.notification_reads for delete to authenticated using (user_id = auth.uid());
