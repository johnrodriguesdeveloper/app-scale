-- Apply BEFORE publishing the app that reads it. Only adds a function.
-- Birthdays of the caller's church today, without exposing the birth date or year.
begin;

create function public.birthdays_today()
returns table (user_id uuid, full_name text, department_name text, phone text)
language sql stable security definer set search_path = '' as $$
  with people as (
    select p.id, p.full_name from public.profiles p
    where p.organization_id = (select me.organization_id from public.profiles me where me.id = auth.uid())
      and to_char(p.birth_date, 'MM-DD') = to_char(now() at time zone 'America/Sao_Paulo', 'MM-DD')
  )
  select people.id, coalesce(people.full_name, 'Membro'),
    (select d.name from public.department_members m join public.departments d on d.id = m.department_id
      where m.user_id = people.id order by m.created_at limit 1),
    c.phone
  from people
  left join public.profile_contacts((select array_agg(id) from people)) c on c.id = people.id
  order by 2
$$;

revoke execute on function public.birthdays_today() from public, anon;
grant execute on function public.birthdays_today() to authenticated;

commit;
