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
