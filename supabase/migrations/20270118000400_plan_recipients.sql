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
