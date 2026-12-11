-- Fase 3: enlace de solo lectura, avisos automáticos y registro de envíos.

-- Plan enviado: además de la instantánea completa, una versión pública sin nombres de menores.
alter table public.plan_sends
  add column snapshot_public jsonb,
  add column auto boolean not null default false;

-- Enlace de solo lectura. El token nunca se guarda en claro: solo su hash (para buscar) y una
-- copia cifrada por la app (para que el administrador pueda volver a verlo y copiarlo).
create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_enc text not null check (char_length(token_enc) between 1 and 500),
  show_kids boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index share_links_one_active_idx on public.share_links (household_id) where revoked_at is null;

-- Preferencias de avisos del hogar. Solo el administrador las ve y cambia.
create table public.notification_settings (
  household_id uuid primary key references public.households (id) on delete cascade,
  auto_send boolean not null default false,
  monday_summary boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Qué aviso automático ya salió (evita duplicados). Solo lo toca el servicio.
create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  kind text not null check (kind in ('monday_summary', 'auto_plan')),
  week_start date not null,
  created_at timestamptz not null default now(),
  unique (household_id, kind, week_start)
);

alter table public.share_links enable row level security;
alter table public.notification_settings enable row level security;
alter table public.notification_log enable row level security;

revoke all on public.share_links, public.notification_settings, public.notification_log
  from anon, authenticated;
-- El token cifrado solo lo ve el administrador; no se concede la columna de hash a nadie más.
grant select on public.share_links to authenticated;
grant select on public.notification_settings to authenticated;

create policy share_links_select on public.share_links for select to authenticated
  using (private.has_role(household_id, 'admin'));
create policy notification_settings_select on public.notification_settings for select to authenticated
  using (private.has_role(household_id, 'admin'));

-- Utilidad interna: a quién se manda un aviso del hogar.
create function private.recipients_of(h uuid) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('member_id', m.id, 'name', m.display_name,
           'email', coalesce(u.email, c.email)) order by m.created_at), '[]'::jsonb)
  from public.household_members m
  left join auth.users u on u.id = m.user_id
  left join public.member_contacts c on c.member_id = m.id
  where m.household_id = h and coalesce(u.email, c.email) is not null
$$;
revoke all on function private.recipients_of(uuid) from public, anon, authenticated;

-- Hogar del administrador que llama (o error).
create function private.admin_household() returns uuid
  language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_household uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select household_id into v_household from public.household_members
    where user_id = v_user and role = 'admin' order by created_at limit 1;
  if v_household is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_household;
end $$;
revoke all on function private.admin_household() from public, anon, authenticated;

-- record_plan_send ahora guarda también la versión pública.
drop function public.record_plan_send(date, jsonb);
create function public.record_plan_send(p_week_start date, p_snapshot jsonb, p_snapshot_public jsonb default null)
  returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid := private.admin_household();
  v_recipients jsonb;
begin
  if p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object' or length(p_snapshot::text) > 100000
     or (p_snapshot_public is not null
         and (jsonb_typeof(p_snapshot_public) <> 'object' or length(p_snapshot_public::text) > 100000)) then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  v_recipients := private.recipients_of(v_household);
  insert into public.plan_sends (household_id, week_start, sent_by, snapshot, snapshot_public, recipient_count)
    values (v_household, p_week_start, auth.uid(), p_snapshot, p_snapshot_public,
            jsonb_array_length(v_recipients));
  return v_recipients;
end $$;
revoke all on function public.record_plan_send(date, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.record_plan_send(date, jsonb, jsonb) to authenticated;

-- Enlace: crear (revoca el anterior y conserva si se muestran nombres de menores).
create function public.create_share_link(p_token_hash text, p_token_enc text) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid := private.admin_household();
  v_kids boolean;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' or p_token_enc is null
     or char_length(p_token_enc) not between 1 and 500 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  select show_kids into v_kids from public.share_links
    where household_id = v_household order by created_at desc limit 1;
  update public.share_links set revoked_at = now()
    where household_id = v_household and revoked_at is null;
  insert into public.share_links (household_id, token_hash, token_enc, show_kids, created_by)
    values (v_household, p_token_hash, p_token_enc, coalesce(v_kids, false), auth.uid());
end $$;

create function public.revoke_share_link() returns void
  language plpgsql security definer set search_path = '' as $$
declare v_household uuid := private.admin_household();
begin
  update public.share_links set revoked_at = now()
    where household_id = v_household and revoked_at is null;
end $$;

create function public.set_share_link_kids(p_show boolean) returns void
  language plpgsql security definer set search_path = '' as $$
declare v_household uuid := private.admin_household();
begin
  if p_show is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  update public.share_links set show_kids = p_show
    where household_id = v_household and revoked_at is null;
end $$;

-- Preferencias de avisos (solo administrador).
create function public.set_notification_settings(p_auto_send boolean, p_monday_summary boolean) returns void
  language plpgsql security definer set search_path = '' as $$
declare v_household uuid := private.admin_household();
begin
  if p_auto_send is null or p_monday_summary is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  insert into public.notification_settings (household_id, auto_send, monday_summary, updated_at)
    values (v_household, p_auto_send, p_monday_summary, now())
    on conflict (household_id) do update
      set auto_send = excluded.auto_send, monday_summary = excluded.monday_summary, updated_at = now();
end $$;

-- Lectura pública por token: devuelve solo lo necesario y nunca datos de otro hogar.
-- Sin plan enviado o con enlace inactivo devuelve null.
create function public.get_shared_plan(p_token_hash text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  l public.share_links;
  s public.plan_sends;
  v_plan jsonb;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  select * into l from public.share_links where token_hash = p_token_hash and revoked_at is null;
  if not found then
    return null;
  end if;
  select * into s from public.plan_sends where household_id = l.household_id
    order by sent_at desc limit 1;
  if found then
    v_plan := case when l.show_kids then s.snapshot else s.snapshot_public end;
  end if;
  insert into public.product_events (household_id, name, props)
    values (l.household_id, 'share_link_opened', jsonb_build_object('has_plan', v_plan is not null));
  return jsonb_build_object(
    'household', (select name from public.households where id = l.household_id),
    'week_start', s.week_start,
    'sent_at', s.sent_at,
    'show_kids', l.show_kids,
    'plan', v_plan);
end $$;

-- Funciones solo para el servicio (tarea programada de avisos).
create function public.service_plan_recipients(p_household uuid) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select private.recipients_of(p_household)
$$;

create function public.service_record_plan_send(p_household uuid, p_week_start date, p_snapshot jsonb,
  p_snapshot_public jsonb, p_auto boolean) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare v_recipients jsonb;
begin
  if p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object' or length(p_snapshot::text) > 100000 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  v_recipients := private.recipients_of(p_household);
  insert into public.plan_sends (household_id, week_start, sent_by, snapshot, snapshot_public, recipient_count, auto)
    values (p_household, p_week_start, null, p_snapshot, p_snapshot_public,
            jsonb_array_length(v_recipients), coalesce(p_auto, false));
  return v_recipients;
end $$;

revoke all on function public.create_share_link(text, text), public.revoke_share_link(),
  public.set_share_link_kids(boolean), public.set_notification_settings(boolean, boolean),
  public.get_shared_plan(text), public.service_plan_recipients(uuid),
  public.service_record_plan_send(uuid, date, jsonb, jsonb, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.create_share_link(text, text), public.revoke_share_link(),
  public.set_share_link_kids(boolean), public.set_notification_settings(boolean, boolean)
  to authenticated;
grant execute on function public.get_shared_plan(text) to anon, authenticated;
grant execute on function public.service_plan_recipients(uuid),
  public.service_record_plan_send(uuid, date, jsonb, jsonb, boolean) to service_role;
grant select, insert, delete on public.notification_log to service_role;
grant select on public.notification_settings, public.plan_sends, public.households, public.share_links,
  public.household_members to service_role;
