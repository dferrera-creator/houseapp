-- Fase 8: mascotas. Ficha y expediente de salud (vacunas, desparasitación, consultas, medicamentos, peso, baños).
-- Quién ve qué: todo el hogar ve (el personal de apoyo cuida a la mascota); administración e integrantes escriben.

create table public.pets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  species text not null check (species in ('perro', 'gato', 'ave', 'pez', 'conejo', 'otro')),
  breed text check (breed is null or char_length(breed) <= 60),
  sex text not null default 'desconocido' check (sex in ('macho', 'hembra', 'desconocido')),
  birth_date date,
  color text check (color is null or char_length(color) <= 40),
  neutered boolean not null default false,
  microchip text check (microchip is null or char_length(microchip) <= 40),
  vet_name text check (vet_name is null or char_length(vet_name) <= 80),
  vet_phone text check (vet_phone is null or char_length(vet_phone) <= 30),
  food text check (food is null or char_length(food) <= 120),
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  unique (household_id, id)
);
create index pets_household_idx on public.pets (household_id);

create table public.pet_records (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  pet_id uuid not null,
  kind text not null check (kind in ('vacuna', 'desparasitacion', 'consulta', 'medicamento', 'peso', 'bano', 'otro')),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  done_on date not null,
  -- Próxima fecha (refuerzo, siguiente dosis, siguiente baño…). Alimenta los "próximos cuidados".
  next_due date,
  weight_grams integer check (weight_grams is null or weight_grams between 1 and 200000),
  cost_cents integer check (cost_cents is null or cost_cents between 0 and 1000000000),
  notes text check (notes is null or char_length(notes) <= 300),
  created_at timestamptz not null default now(),
  check (next_due is null or next_due >= done_on),
  check (kind <> 'peso' or weight_grams is not null),
  foreign key (household_id, pet_id) references public.pets (household_id, id) on delete cascade
);
create index pet_records_pet_idx on public.pet_records (household_id, pet_id, done_on desc);
create index pet_records_due_idx on public.pet_records (household_id, next_due) where next_due is not null;

alter table public.pets enable row level security;
alter table public.pet_records enable row level security;
revoke all on public.pets, public.pet_records from anon, authenticated;

grant select, delete on public.pets, public.pet_records to authenticated;
grant insert (household_id, name, species, breed, sex, birth_date, color, neutered, microchip, vet_name, vet_phone, food, notes)
  on public.pets to authenticated;
grant update (name, species, breed, sex, birth_date, color, neutered, microchip, vet_name, vet_phone, food, notes)
  on public.pets to authenticated;
grant insert (household_id, pet_id, kind, title, done_on, next_due, weight_grams, cost_cents, notes) on public.pet_records to authenticated;
grant update (kind, title, done_on, next_due, weight_grams, cost_cents, notes) on public.pet_records to authenticated;

create policy pets_select on public.pets for select to authenticated using (private.is_member_of(household_id));
create policy pets_insert on public.pets for insert to authenticated with check (private.can_see_household_data(household_id));
create policy pets_update on public.pets for update to authenticated
  using (private.can_see_household_data(household_id)) with check (private.can_see_household_data(household_id));
create policy pets_delete on public.pets for delete to authenticated using (private.can_see_household_data(household_id));

create policy pet_records_select on public.pet_records for select to authenticated using (private.is_member_of(household_id));
create policy pet_records_insert on public.pet_records for insert to authenticated with check (private.can_see_household_data(household_id));
create policy pet_records_update on public.pet_records for update to authenticated
  using (private.can_see_household_data(household_id)) with check (private.can_see_household_data(household_id));
create policy pet_records_delete on public.pet_records for delete to authenticated using (private.can_see_household_data(household_id));
