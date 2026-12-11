-- Fase 8: presupuesto. Ingresos y gastos del hogar, y un límite mensual opcional por categoría.
-- Quién ve qué: administración e integrantes; el personal de apoyo no ve dinero.

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  kind text not null check (kind in ('income', 'expense')),
  -- Siempre positivo; el signo lo da `kind`. Centavos de MXN.
  amount_cents integer not null check (amount_cents between 1 and 1000000000),
  category text not null check (category in (
    'salario', 'extra', 'regalo', 'otro_ingreso',
    'despensa', 'hogar', 'servicios', 'transporte', 'salud', 'educacion', 'ocio', 'mascotas', 'otro_gasto'
  )),
  occurred_on date not null,
  note text check (note is null or char_length(note) <= 120),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  -- Las categorías de ingreso solo van con ingresos, y las de gasto con gastos.
  check ((kind = 'income') = (category in ('salario', 'extra', 'regalo', 'otro_ingreso')))
);
create index transactions_household_day_idx on public.transactions (household_id, occurred_on desc);

create table public.budgets (
  household_id uuid not null references public.households (id) on delete cascade,
  category text not null check (category in (
    'despensa', 'hogar', 'servicios', 'transporte', 'salud', 'educacion', 'ocio', 'mascotas', 'otro_gasto'
  )),
  limit_cents integer not null check (limit_cents between 1 and 1000000000),
  updated_at timestamptz not null default now(),
  primary key (household_id, category)
);

alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
revoke all on public.transactions, public.budgets from anon, authenticated;

grant select, delete on public.transactions, public.budgets to authenticated;
grant insert (household_id, kind, amount_cents, category, occurred_on, note) on public.transactions to authenticated;
grant update (kind, amount_cents, category, occurred_on, note) on public.transactions to authenticated;
grant insert (household_id, category, limit_cents) on public.budgets to authenticated;
grant update (limit_cents, updated_at) on public.budgets to authenticated;

create policy transactions_select on public.transactions for select to authenticated using (private.can_see_household_data(household_id));
create policy transactions_insert on public.transactions for insert to authenticated with check (private.can_see_household_data(household_id));
create policy transactions_update on public.transactions for update to authenticated
  using (private.can_see_household_data(household_id)) with check (private.can_see_household_data(household_id));
create policy transactions_delete on public.transactions for delete to authenticated using (private.can_see_household_data(household_id));

create policy budgets_select on public.budgets for select to authenticated using (private.can_see_household_data(household_id));
create policy budgets_insert on public.budgets for insert to authenticated with check (private.can_see_household_data(household_id));
create policy budgets_update on public.budgets for update to authenticated
  using (private.can_see_household_data(household_id)) with check (private.can_see_household_data(household_id));
create policy budgets_delete on public.budgets for delete to authenticated using (private.can_see_household_data(household_id));
