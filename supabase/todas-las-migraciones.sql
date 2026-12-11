-- Fase 0: hogares, integrantes e invitaciones, con seguridad por fila (RLS).
--
-- Roles:
--   admin  : la persona que paga; controla el hogar.
--   member : integrante con cuenta; ve y edita datos del hogar.
--   staff  : personal de apoyo; vista limitada (solo su propio registro).
-- Un integrante puede existir sin cuenta (user_id nulo): es un registro del hogar.

create type public.household_role as enum ('admin', 'member', 'staff');

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  timezone text not null default 'America/Mexico_City',
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  role public.household_role not null default 'member',
  color_index smallint check (color_index between 1 and 6),
  created_at timestamptz not null default now(),
  unique (household_id, user_id),
  unique (household_id, color_index)
);
-- Un solo administrador por hogar (V1: una sola persona paga).
create unique index household_members_one_admin on public.household_members (household_id)
  where role = 'admin';
create index household_members_user_idx on public.household_members (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.household_members (id) on delete cascade,
  token_hash text not null unique,
  invited_email text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id),
  revoked_at timestamptz
);
create index invitations_household_idx on public.invitations (household_id);

-- RLS activado en todas las tablas, sin política = sin acceso.
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.invitations enable row level security;

-- Privilegios mínimos: lo que no se concede aquí solo pasa por las funciones de abajo.
revoke all on public.households, public.household_members, public.invitations from anon, authenticated;
grant select on public.households to authenticated;
grant update (name, timezone) on public.households to authenticated;
grant delete on public.households to authenticated;
grant select on public.household_members to authenticated;
grant insert (household_id, display_name, role, color_index) on public.household_members to authenticated;
grant update (display_name, color_index) on public.household_members to authenticated;
grant delete on public.household_members to authenticated;
grant select on public.invitations to authenticated;

-- Funciones auxiliares en un esquema no expuesto por la API. Son security definer
-- para consultar household_members sin recursión de políticas.
create schema private;
grant usage on schema private to authenticated;

create function private.is_member_of(h uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = h and m.user_id = auth.uid()
  )
$$;

create function private.has_role(h uuid, r public.household_role) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = h and m.user_id = auth.uid() and m.role = r
  )
$$;

-- Admin y member ven los datos del hogar; staff no (cada módulo decide qué le muestra).
create function private.can_see_household_data(h uuid) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = h and m.user_id = auth.uid() and m.role in ('admin', 'member')
  )
$$;

revoke all on function private.is_member_of(uuid), private.has_role(uuid, public.household_role),
  private.can_see_household_data(uuid) from public;
grant execute on function private.is_member_of(uuid), private.has_role(uuid, public.household_role),
  private.can_see_household_data(uuid) to authenticated;

-- Políticas: households
create policy households_select on public.households for select to authenticated
  using (private.is_member_of(id));
create policy households_update on public.households for update to authenticated
  using (private.has_role(id, 'admin')) with check (private.has_role(id, 'admin'));
create policy households_delete on public.households for delete to authenticated
  using (private.has_role(id, 'admin'));

-- Políticas: household_members
create policy members_select on public.household_members for select to authenticated
  using (user_id = auth.uid() or private.can_see_household_data(household_id));
create policy members_insert on public.household_members for insert to authenticated
  with check (private.has_role(household_id, 'admin') and role <> 'admin');
create policy members_update on public.household_members for update to authenticated
  using (user_id = auth.uid() or private.has_role(household_id, 'admin'))
  with check (user_id = auth.uid() or private.has_role(household_id, 'admin'));
create policy members_delete on public.household_members for delete to authenticated
  using (private.has_role(household_id, 'admin') and role <> 'admin');

-- Políticas: invitations (solo el administrador las ve; el token nunca se guarda en claro)
create policy invitations_select on public.invitations for select to authenticated
  using (private.has_role(household_id, 'admin'));

-- Funciones públicas (RPC)

create function public.create_household(p_name text, p_display_name text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_household uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  insert into public.households (name, created_by) values (p_name, v_user)
    returning id into v_household;
  insert into public.household_members (household_id, user_id, display_name, role, color_index)
    values (v_household, v_user, p_display_name, 'admin', 1);
  return v_household;
end $$;

create function public.set_member_role(p_member_id uuid, p_role public.household_role) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid;
  v_current public.household_role;
begin
  if p_role = 'admin' then
    raise exception 'admin_role_is_not_assignable' using errcode = '42501';
  end if;
  select household_id, role into v_household, v_current
    from public.household_members where id = p_member_id;
  if v_household is null or not private.has_role(v_household, 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_current = 'admin' then
    raise exception 'admin_role_is_not_assignable' using errcode = '42501';
  end if;
  update public.household_members set role = p_role where id = p_member_id;
end $$;

-- Devuelve el token en claro una sola vez; solo se guarda su hash.
create function public.create_invitation(p_member_id uuid, p_email text default null) returns text
  language plpgsql security definer set search_path = '' as $$
declare
  v_member public.household_members;
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  select * into v_member from public.household_members where id = p_member_id;
  if v_member.id is null or not private.has_role(v_member.household_id, 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_member.user_id is not null then
    raise exception 'member_already_has_account' using errcode = '23505';
  end if;
  update public.invitations set revoked_at = now()
    where member_id = p_member_id and accepted_at is null and revoked_at is null;
  insert into public.invitations (household_id, member_id, token_hash, invited_email, created_by)
    values (v_member.household_id, p_member_id,
            encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
            nullif(lower(btrim(p_email)), ''), auth.uid());
  return v_token;
end $$;

create function public.revoke_invitation(p_invitation_id uuid) returns void
  language plpgsql security definer set search_path = '' as $$
declare v_household uuid;
begin
  select household_id into v_household from public.invitations where id = p_invitation_id;
  if v_household is null or not private.has_role(v_household, 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.invitations set revoked_at = now()
    where id = p_invitation_id and accepted_at is null and revoked_at is null;
end $$;

-- Vista previa para la pantalla de aceptar (también para personas sin sesión).
create function public.get_invitation_preview(p_token text)
  returns table (household_name text, member_name text)
  language sql stable security definer set search_path = '' as $$
  select h.name, m.display_name
  from public.invitations i
  join public.households h on h.id = i.household_id
  join public.household_members m on m.id = i.member_id
  where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
$$;

create function public.accept_invitation(p_token text) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_inv public.invitations;
  v_email text;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select * into v_inv from public.invitations
    where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    for update;
  if v_inv.id is null or v_inv.accepted_at is not null or v_inv.revoked_at is not null
     or v_inv.expires_at <= now() then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;
  if v_inv.invited_email is not null then
    select lower(email) into v_email from auth.users where id = v_user;
    if v_email is distinct from v_inv.invited_email then
      raise exception 'invitation_email_mismatch' using errcode = 'P0001';
    end if;
  end if;
  if exists (select 1 from public.household_members
             where household_id = v_inv.household_id and user_id = v_user) then
    raise exception 'already_member' using errcode = '23505';
  end if;
  update public.household_members set user_id = v_user where id = v_inv.member_id and user_id is null;
  if not found then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;
  update public.invitations set accepted_at = now(), accepted_by = v_user where id = v_inv.id;
  return v_inv.household_id;
end $$;

revoke all on function public.create_household(text, text), public.set_member_role(uuid, public.household_role),
  public.create_invitation(uuid, text), public.revoke_invitation(uuid), public.get_invitation_preview(text),
  public.accept_invitation(text) from public, anon, authenticated;
grant execute on function public.create_household(text, text), public.set_member_role(uuid, public.household_role),
  public.create_invitation(uuid, text), public.revoke_invitation(uuid), public.accept_invitation(text)
  to authenticated;
grant execute on function public.get_invitation_preview(text) to anon, authenticated;
-- Fase 1: respuestas del onboarding, lista de compras, eventos y medición mínima.
--
-- Quién ve qué (decisión de producto de la fase 1):
--   onboarding_answers : admin y member. El personal de apoyo NO las ve.
--   shopping_* y events: lectura para admin, member y staff (staff suele hacer el mandado).
--                        Escritura para admin y member; staff solo lee.

-- Integrantes: año de nacimiento (para niños) y llave compuesta para ligar otras tablas
-- al mismo hogar sin que un evento apunte a un integrante de otra casa.
alter table public.household_members
  add column birth_year smallint check (birth_year between 1900 and 2100);
alter table public.household_members
  add constraint household_members_household_id_id_key unique (household_id, id);
grant insert (birth_year) on public.household_members to authenticated;
grant update (birth_year) on public.household_members to authenticated;

create table public.onboarding_answers (
  household_id uuid primary key references public.households (id) on delete cascade,
  household_size smallint not null check (household_size between 1 and 20),
  shop_preference text not null check (shop_preference in ('tianguis', 'super', 'ambos')),
  -- 0 = domingo ... 6 = sábado
  plan_day smallint not null check (plan_day between 0 and 6),
  completed_at timestamptz not null default now()
);

create table public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  week_start date not null,
  created_at timestamptz not null default now(),
  unique (household_id, week_start),
  unique (household_id, id)
);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  list_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  quantity text check (quantity is null or char_length(quantity) <= 30),
  category text not null default 'otros' check (char_length(category) between 1 and 40),
  store text not null check (store in ('tianguis', 'super')),
  checked boolean not null default false,
  source text not null default 'manual' check (source in ('sugerido', 'manual')),
  position int not null default 0,
  created_at timestamptz not null default now(),
  foreign key (household_id, list_id)
    references public.shopping_lists (household_id, id) on delete cascade
);
create index shopping_items_list_idx on public.shopping_items (list_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  member_id uuid,
  kind text not null default 'otro' check (kind in ('plan', 'mandado', 'escuela', 'otro')),
  source text not null default 'manual' check (source in ('sugerido', 'manual')),
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at),
  foreign key (household_id, member_id)
    references public.household_members (household_id, id) on delete set null (member_id)
);
create index events_household_start_idx on public.events (household_id, starts_at);

-- Medición de producto. Sin lectura directa: la fase 7 agrega el tablero.
create table public.product_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (name ~ '^[a-z_]{1,60}$'),
  props jsonb not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.onboarding_answers enable row level security;
alter table public.shopping_lists enable row level security;
alter table public.shopping_items enable row level security;
alter table public.events enable row level security;
alter table public.product_events enable row level security;

revoke all on public.onboarding_answers, public.shopping_lists, public.shopping_items,
  public.events, public.product_events from anon, authenticated;
grant select on public.onboarding_answers, public.shopping_lists to authenticated;
grant select, delete on public.shopping_items, public.events to authenticated;
grant insert (household_id, list_id, name, quantity, category, store, position, source)
  on public.shopping_items to authenticated;
grant update (name, quantity, category, store, checked, position) on public.shopping_items to authenticated;
grant insert (household_id, title, starts_at, ends_at, all_day, member_id, kind, source)
  on public.events to authenticated;
grant update (title, starts_at, ends_at, all_day, member_id) on public.events to authenticated;

create policy onboarding_answers_select on public.onboarding_answers for select to authenticated
  using (private.can_see_household_data(household_id));

create policy shopping_lists_select on public.shopping_lists for select to authenticated
  using (private.is_member_of(household_id));

create policy shopping_items_select on public.shopping_items for select to authenticated
  using (private.is_member_of(household_id));
create policy shopping_items_insert on public.shopping_items for insert to authenticated
  with check (private.can_see_household_data(household_id));
create policy shopping_items_update on public.shopping_items for update to authenticated
  using (private.can_see_household_data(household_id))
  with check (private.can_see_household_data(household_id));
create policy shopping_items_delete on public.shopping_items for delete to authenticated
  using (private.can_see_household_data(household_id));

create policy events_select on public.events for select to authenticated
  using (private.is_member_of(household_id));
create policy events_insert on public.events for insert to authenticated
  with check (private.can_see_household_data(household_id));
create policy events_update on public.events for update to authenticated
  using (private.can_see_household_data(household_id))
  with check (private.can_see_household_data(household_id));
create policy events_delete on public.events for delete to authenticated
  using (private.can_see_household_data(household_id));

-- Guarda todo el onboarding en una sola transacción: respuestas, niños como integrantes
-- (sin cuenta), primera lista y primera semana. Solo el administrador, una sola vez.
create function public.save_onboarding(
  p_size int, p_shop text, p_plan_day int, p_week_start date,
  p_kids jsonb, p_items jsonb, p_events jsonb
) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_household uuid;
  v_list uuid;
  v_kid jsonb;
  v_item jsonb;
  v_ev jsonb;
  v_id uuid;
  v_color smallint;
  v_age int;
  v_kid_ids uuid[] := '{}';
  v_pos int := 0;
  v_idx int;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select household_id into v_household from public.household_members
    where user_id = v_user and role = 'admin' order by created_at limit 1;
  if v_household is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if exists (select 1 from public.onboarding_answers where household_id = v_household) then
    raise exception 'already_onboarded' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_kids) is distinct from 'array' or jsonb_array_length(p_kids) > 12
     or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 60
     or jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events) > 80 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  insert into public.onboarding_answers (household_id, household_size, shop_preference, plan_day)
    values (v_household, p_size, p_shop, p_plan_day);

  for v_kid in select * from jsonb_array_elements(p_kids) loop
    v_age := (v_kid ->> 'age')::int;
    if v_age is null or v_age not between 0 and 17 then
      raise exception 'invalid_input' using errcode = '22023';
    end if;
    select min(c) into v_color from generate_series(1, 6) c
      where not exists (select 1 from public.household_members m
                        where m.household_id = v_household and m.color_index = c);
    insert into public.household_members (household_id, display_name, role, color_index, birth_year)
      values (v_household, v_kid ->> 'name', 'member', v_color,
              extract(year from now())::int - v_age)
      returning id into v_id;
    v_kid_ids := v_kid_ids || v_id;
  end loop;

  insert into public.shopping_lists (household_id, week_start) values (v_household, p_week_start)
    returning id into v_list;

  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.shopping_items
      (household_id, list_id, name, quantity, category, store, position, source)
      values (v_household, v_list, v_item ->> 'name', v_item ->> 'quantity',
              coalesce(v_item ->> 'category', 'otros'), v_item ->> 'store', v_pos, 'sugerido');
    v_pos := v_pos + 1;
  end loop;

  for v_ev in select * from jsonb_array_elements(p_events) loop
    v_idx := (v_ev ->> 'kid_index')::int;
    insert into public.events (household_id, title, starts_at, ends_at, all_day, member_id, kind, source)
      values (v_household, v_ev ->> 'title', (v_ev ->> 'starts_at')::timestamptz,
              (v_ev ->> 'ends_at')::timestamptz, coalesce((v_ev ->> 'all_day')::boolean, false),
              case when v_idx is null then null else v_kid_ids[v_idx + 1] end,
              coalesce(v_ev ->> 'kind', 'otro'), 'sugerido');
  end loop;

  return v_household;
end $$;

create function public.track_event(p_name text, p_props jsonb default '{}') returns void
  language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_props is null or jsonb_typeof(p_props) <> 'object' or length(p_props::text) > 2000 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  insert into public.product_events (household_id, user_id, name, props)
    values ((select household_id from public.household_members
             where user_id = v_user order by created_at limit 1), v_user, p_name, p_props);
end $$;

revoke all on function public.save_onboarding(int, text, int, date, jsonb, jsonb, jsonb),
  public.track_event(text, jsonb) from public, anon, authenticated;
grant execute on function public.save_onboarding(int, text, int, date, jsonb, jsonb, jsonb),
  public.track_event(text, jsonb) to authenticated;
-- Fase 2 · Ritual del domingo: lista recurrente, despensa, repetición semanal de eventos,
-- contactos de correo y plan enviado.

-- Lista: lo marcado "siempre" vuelve cada semana.
alter table public.shopping_items add column recurring boolean not null default false;
grant insert (recurring) on public.shopping_items to authenticated;
grant update (recurring) on public.shopping_items to authenticated;

-- Eventos: repetición semanal (cubre escuela, clases y rutinas).
alter table public.events add column recurrence text not null default 'none'
  check (recurrence in ('none', 'weekly'));
grant insert (recurrence) on public.events to authenticated;
grant update (recurrence) on public.events to authenticated;

-- Despensa: lo que se tiene y lo que falta, sin cantidades.
create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  category text not null default 'otros' check (char_length(category) between 1 and 40),
  store text not null check (store in ('tianguis', 'super')),
  status text not null default 'tengo' check (status in ('tengo', 'falta')),
  created_at timestamptz not null default now()
);
create unique index pantry_items_name_idx on public.pantry_items (household_id, lower(btrim(name)));

-- Correo de integrantes sin cuenta: solo lo ve y lo cambia el administrador.
create table public.member_contacts (
  member_id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  email text not null check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  foreign key (household_id, member_id)
    references public.household_members (household_id, id) on delete cascade
);

-- Plan enviado: instantánea de lo que se mandó. Solo se escribe con record_plan_send.
create table public.plan_sends (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  week_start date not null,
  sent_by uuid references auth.users (id) on delete set null,
  sent_at timestamptz not null default now(),
  snapshot jsonb not null,
  recipient_count int not null default 0
);
create index plan_sends_household_idx on public.plan_sends (household_id, sent_at desc);

alter table public.pantry_items enable row level security;
alter table public.member_contacts enable row level security;
alter table public.plan_sends enable row level security;

revoke all on public.pantry_items, public.member_contacts, public.plan_sends from anon, authenticated;
grant select, delete on public.pantry_items to authenticated;
grant insert (household_id, name, category, store, status) on public.pantry_items to authenticated;
grant update (name, category, store, status) on public.pantry_items to authenticated;
grant select, delete on public.member_contacts to authenticated;
grant insert (household_id, member_id, email) on public.member_contacts to authenticated;
grant update (email) on public.member_contacts to authenticated;
grant select on public.plan_sends to authenticated;

create policy pantry_select on public.pantry_items for select to authenticated
  using (private.is_member_of(household_id));
create policy pantry_insert on public.pantry_items for insert to authenticated
  with check (private.can_see_household_data(household_id));
create policy pantry_update on public.pantry_items for update to authenticated
  using (private.can_see_household_data(household_id))
  with check (private.can_see_household_data(household_id));
create policy pantry_delete on public.pantry_items for delete to authenticated
  using (private.can_see_household_data(household_id));

create policy contacts_select on public.member_contacts for select to authenticated
  using (private.has_role(household_id, 'admin'));
create policy contacts_insert on public.member_contacts for insert to authenticated
  with check (private.has_role(household_id, 'admin'));
create policy contacts_update on public.member_contacts for update to authenticated
  using (private.has_role(household_id, 'admin')) with check (private.has_role(household_id, 'admin'));
create policy contacts_delete on public.member_contacts for delete to authenticated
  using (private.has_role(household_id, 'admin'));

create policy plan_sends_select on public.plan_sends for select to authenticated
  using (private.is_member_of(household_id));

-- Abre la lista de una semana (lunes). Si no existe, la crea con lo recurrente y lo que
-- quedó sin comprar de la lista anterior más reciente. Idempotente.
create function public.open_week(p_week_start date) returns uuid
  language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_household uuid;
  v_list uuid;
  v_prev uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select household_id into v_household from public.household_members
    where user_id = v_user and role in ('admin', 'member') order by created_at limit 1;
  if v_household is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select id into v_list from public.shopping_lists
    where household_id = v_household and week_start = p_week_start;
  if v_list is not null then
    return v_list;
  end if;
  insert into public.shopping_lists (household_id, week_start) values (v_household, p_week_start)
    on conflict (household_id, week_start) do nothing
    returning id into v_list;
  if v_list is null then -- otra sesión la creó al mismo tiempo
    select id into v_list from public.shopping_lists
      where household_id = v_household and week_start = p_week_start;
    return v_list;
  end if;
  select id into v_prev from public.shopping_lists
    where household_id = v_household and week_start < p_week_start
    order by week_start desc limit 1;
  if v_prev is not null then
    insert into public.shopping_items (household_id, list_id, name, quantity, category, store, recurring, source, position)
      select household_id, v_list, name, quantity, category, store, recurring, 'sugerido', position
      from public.shopping_items
      where list_id = v_prev and (recurring or not checked);
  end if;
  return v_list;
end $$;

-- Guarda el plan enviado y devuelve a quién mandarlo (correo de la cuenta o el que agregó
-- el administrador). Solo el administrador.
create function public.record_plan_send(p_week_start date, p_snapshot jsonb) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_household uuid;
  v_recipients jsonb;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select household_id into v_household from public.household_members
    where user_id = v_user and role = 'admin' order by created_at limit 1;
  if v_household is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object' or length(p_snapshot::text) > 100000 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('member_id', id, 'name', display_name, 'email', email)), '[]'::jsonb)
    into v_recipients
    from (
      select m.id, m.display_name, coalesce(u.email, c.email) as email
      from public.household_members m
      left join auth.users u on u.id = m.user_id
      left join public.member_contacts c on c.member_id = m.id
      where m.household_id = v_household and coalesce(u.email, c.email) is not null
      order by m.created_at
    ) r;
  insert into public.plan_sends (household_id, week_start, sent_by, snapshot, recipient_count)
    values (v_household, p_week_start, v_user, p_snapshot, jsonb_array_length(v_recipients));
  return v_recipients;
end $$;

revoke all on function public.open_week(date), public.record_plan_send(date, jsonb)
  from public, anon, authenticated;
grant execute on function public.open_week(date), public.record_plan_send(date, jsonb) to authenticated;
-- Quién recibiría el plan (sin guardarlo): correo de la cuenta o el que agregó el administrador.
create function public.plan_recipients() returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_household uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select household_id into v_household from public.household_members
    where user_id = v_user and role = 'admin' order by created_at limit 1;
  if v_household is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'member_id', m.id, 'name', m.display_name,
             'email', coalesce(u.email, c.email)) order by m.created_at), '[]'::jsonb)
    from public.household_members m
    left join auth.users u on u.id = m.user_id
    left join public.member_contacts c on c.member_id = m.id
    where m.household_id = v_household
  );
end $$;

revoke all on function public.plan_recipients() from public, anon, authenticated;
grant execute on function public.plan_recipients() to authenticated;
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
