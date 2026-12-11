-- Fase 4: finanzas ligera. Solo servicios y pagos recurrentes; no hay gastos, presupuestos ni bancos.
-- Quién ve qué: administración e integrantes ven y editan; el personal de apoyo no ve dinero.

create table public.recurring_bills (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  -- Monto aproximado en centavos de MXN; opcional (hay recibos que varían).
  amount_cents integer check (amount_cents is null or amount_cents between 0 and 100000000),
  frequency text not null check (frequency in ('monthly', 'bimonthly', 'annual')),
  due_day smallint not null check (due_day between 1 and 31),
  -- Mes de referencia: obligatorio en anual; en bimestral marca el primero de cada par.
  due_month smallint check (due_month between 1 and 12),
  remind_days smallint not null default 3 check (remind_days between 0 and 14),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (frequency = 'monthly' or due_month is not null),
  unique (household_id, id)
);
create index recurring_bills_household_idx on public.recurring_bills (household_id);

create table public.bill_payments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  bill_id uuid not null,
  due_date date not null,
  paid_at timestamptz not null default now(),
  paid_by uuid default auth.uid() references auth.users (id) on delete set null,
  unique (bill_id, due_date),
  foreign key (household_id, bill_id) references public.recurring_bills (household_id, id) on delete cascade
);
create index bill_payments_household_idx on public.bill_payments (household_id, due_date);

alter table public.recurring_bills enable row level security;
alter table public.bill_payments enable row level security;
revoke all on public.recurring_bills, public.bill_payments from anon, authenticated;

grant select, delete on public.recurring_bills, public.bill_payments to authenticated;
grant insert (household_id, name, amount_cents, frequency, due_day, due_month, remind_days, active)
  on public.recurring_bills to authenticated;
grant update (name, amount_cents, frequency, due_day, due_month, remind_days, active)
  on public.recurring_bills to authenticated;
grant insert (household_id, bill_id, due_date) on public.bill_payments to authenticated;

create policy recurring_bills_select on public.recurring_bills for select to authenticated
  using (private.can_see_household_data(household_id));
create policy recurring_bills_insert on public.recurring_bills for insert to authenticated
  with check (private.can_see_household_data(household_id));
create policy recurring_bills_update on public.recurring_bills for update to authenticated
  using (private.can_see_household_data(household_id))
  with check (private.can_see_household_data(household_id));
create policy recurring_bills_delete on public.recurring_bills for delete to authenticated
  using (private.can_see_household_data(household_id));

create policy bill_payments_select on public.bill_payments for select to authenticated
  using (private.can_see_household_data(household_id));
create policy bill_payments_insert on public.bill_payments for insert to authenticated
  with check (private.can_see_household_data(household_id));
create policy bill_payments_delete on public.bill_payments for delete to authenticated
  using (private.can_see_household_data(household_id));
