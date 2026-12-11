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
