-- Fase 5: tareas y rutinas (ligero) y retos familiares (mínimo).
-- Quién ve qué: todo el hogar (incluido el personal de apoyo) ve las tareas y marca las hechas;
-- administración e integrantes las crean y editan. Retos: solo administración e integrantes.

create table public.chores (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  member_id uuid,
  -- 'weekly' = se repite cada semana el día indicado; 'none' = solo la semana de `week_start`.
  recurrence text not null default 'weekly' check (recurrence in ('none', 'weekly')),
  -- 0 = domingo ... 6 = sábado (igual que plan_day).
  weekday smallint not null check (weekday between 0 and 6),
  week_start date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((recurrence = 'none') = (week_start is not null)),
  unique (household_id, id),
  foreign key (household_id, member_id)
    references public.household_members (household_id, id) on delete set null (member_id)
);
create index chores_household_idx on public.chores (household_id);

create table public.chore_completions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  chore_id uuid not null,
  week_start date not null,
  done_at timestamptz not null default now(),
  done_by uuid default auth.uid() references auth.users (id) on delete set null,
  unique (chore_id, week_start),
  foreign key (household_id, chore_id) references public.chores (household_id, id) on delete cascade
);

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  goal smallint not null check (goal between 1 and 200),
  ends_on date not null,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (household_id, id)
);
-- Un reto activo por hogar.
create unique index challenges_one_open_idx on public.challenges (household_id) where closed_at is null;

create table public.challenge_checkins (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  challenge_id uuid not null,
  member_id uuid not null,
  day date not null,
  created_at timestamptz not null default now(),
  -- A lo más un punto por persona y día: nadie "gana" repitiendo toques.
  unique (challenge_id, member_id, day),
  foreign key (household_id, challenge_id) references public.challenges (household_id, id) on delete cascade,
  foreign key (household_id, member_id) references public.household_members (household_id, id) on delete cascade
);

alter table public.chores enable row level security;
alter table public.chore_completions enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_checkins enable row level security;
revoke all on public.chores, public.chore_completions, public.challenges, public.challenge_checkins
  from anon, authenticated;

grant select, delete on public.chores, public.chore_completions, public.challenges, public.challenge_checkins
  to authenticated;
grant insert (household_id, title, member_id, recurrence, weekday, week_start) on public.chores to authenticated;
grant update (title, member_id, recurrence, weekday, week_start, active) on public.chores to authenticated;
grant insert (household_id, chore_id, week_start) on public.chore_completions to authenticated;
grant insert (household_id, title, goal, ends_on) on public.challenges to authenticated;
grant update (closed_at) on public.challenges to authenticated;
grant insert (household_id, challenge_id, member_id, day) on public.challenge_checkins to authenticated;

-- Tareas: todos leen; marcar hecha puede hacerlo cualquiera del hogar; editar, administración e integrantes.
create policy chores_select on public.chores for select to authenticated
  using (private.is_member_of(household_id));
create policy chores_insert on public.chores for insert to authenticated
  with check (private.can_see_household_data(household_id));
create policy chores_update on public.chores for update to authenticated
  using (private.can_see_household_data(household_id))
  with check (private.can_see_household_data(household_id));
create policy chores_delete on public.chores for delete to authenticated
  using (private.can_see_household_data(household_id));

create policy chore_completions_select on public.chore_completions for select to authenticated
  using (private.is_member_of(household_id));
create policy chore_completions_insert on public.chore_completions for insert to authenticated
  with check (private.is_member_of(household_id));
create policy chore_completions_delete on public.chore_completions for delete to authenticated
  using (private.is_member_of(household_id));

-- Retos: administración e integrantes.
create policy challenges_select on public.challenges for select to authenticated
  using (private.can_see_household_data(household_id));
create policy challenges_insert on public.challenges for insert to authenticated
  with check (private.can_see_household_data(household_id));
create policy challenges_update on public.challenges for update to authenticated
  using (private.can_see_household_data(household_id))
  with check (private.can_see_household_data(household_id));
create policy challenges_delete on public.challenges for delete to authenticated
  using (private.has_role(household_id, 'admin'));

create policy challenge_checkins_select on public.challenge_checkins for select to authenticated
  using (private.can_see_household_data(household_id));
create policy challenge_checkins_insert on public.challenge_checkins for insert to authenticated
  with check (private.can_see_household_data(household_id));
create policy challenge_checkins_delete on public.challenge_checkins for delete to authenticated
  using (private.can_see_household_data(household_id));
