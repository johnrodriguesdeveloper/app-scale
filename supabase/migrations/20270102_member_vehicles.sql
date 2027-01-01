-- Apply BEFORE publishing the app that asks for the plate. Only adds objects.
begin;

-- One answer per person. A null plate means "I have no car".
create table public.member_vehicles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  plate text check (plate ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  updated_at timestamptz not null default now()
);

alter table public.member_vehicles enable row level security;
revoke all on public.member_vehicles from anon, authenticated;
grant select, insert, update on public.member_vehicles to authenticated;

create policy "Cada pessoa cuida da propria placa"
on public.member_vehicles for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Functions whose members may search plates. Kept apart from department_functions because
-- leaders can edit that table and could give themselves access. Nobody reaches it through the API.
create table public.plate_search_functions (
  function_id uuid primary key references public.department_functions(id) on delete cascade
);
alter table public.plate_search_functions enable row level security;
revoke all on public.plate_search_functions from anon, authenticated;

insert into public.plate_search_functions (function_id)
select f.id from public.department_functions f
join public.departments d on d.id = f.department_id
where d.name = 'Diaconato' and f.name in ('Coordenador', 'Coordenadora');

-- Members with one of those functions, leaders of its department, and admins.
create function public.can_search_plates()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (
    select 1 from public.plate_search_functions s
    join public.department_functions f on f.id = s.function_id
    where public.is_department_leader_or_ancestor(f.department_id, auth.uid())
      or exists (
        select 1 from public.member_functions mf
        join public.department_members m on m.id = mf.member_id
        where mf.function_id = s.function_id and m.user_id = auth.uid())
  )
$$;

-- Needs 3 characters, so the whole list cannot be read at once.
create function public.search_plates(p_term text)
returns table (user_id uuid, full_name text, plate text)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_term text := upper(regexp_replace(p_term, '[^a-zA-Z0-9]', '', 'g'));
begin
  if public.can_search_plates() is not true then
    raise exception 'Você não tem permissão para buscar placas.' using errcode = '42501';
  end if;
  if v_term is null or length(v_term) < 3 then return; end if;

  return query
  select p.id, coalesce(p.full_name, 'Sem nome'), v.plate
  from public.member_vehicles v join public.profiles p on p.id = v.user_id
  where v.plate like '%' || v_term || '%'
    and p.organization_id = (select me.organization_id from public.profiles me where me.id = auth.uid())
  order by v.plate, 2
  limit 20;
end $$;

revoke execute on function public.can_search_plates() from public, anon;
revoke execute on function public.search_plates(text) from public, anon;
grant execute on function public.can_search_plates() to authenticated;
grant execute on function public.search_plates(text) to authenticated;

commit;
