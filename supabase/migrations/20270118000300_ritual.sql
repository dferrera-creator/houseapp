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
