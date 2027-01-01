-- Apply BEFORE publishing the app that registers visitors' cars. The app already online ignores the new columns.
begin;

-- Cars of people who do not use the app. Reached only through the functions below.
create table public.visitor_vehicles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  phone text not null check (length(regexp_replace(phone, '\D', '', 'g')) between 10 and 11),
  plate text not null check (plate ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  created_at timestamptz not null default now(),
  unique (organization_id, plate)
);

alter table public.visitor_vehicles enable row level security;
revoke all on public.visitor_vehicles from anon, authenticated;

-- Whoever may search plates may also register and delete visitors' cars.
create function public.add_visitor_vehicle(p_full_name text, p_phone text, p_plate text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.can_search_plates() is not true then
    raise exception 'Você não tem permissão para cadastrar carros.' using errcode = '42501';
  end if;
  insert into public.visitor_vehicles (organization_id, full_name, phone, plate)
  select p.organization_id, btrim(p_full_name), p_phone, p_plate
  from public.profiles p where p.id = auth.uid();
end $$;

create function public.delete_visitor_vehicle(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.can_search_plates() is not true then
    raise exception 'Você não tem permissão para excluir carros.' using errcode = '42501';
  end if;
  delete from public.visitor_vehicles v
  where v.id = p_id
    and v.organization_id = (select p.organization_id from public.profiles p where p.id = auth.uid());
end $$;

-- Same rules as before. Now includes the phone, so the owner can be called, and visitors' cars.
-- Members come with user_id and visitors with visitor_id.
drop function public.search_plates(text);

create function public.search_plates(p_term text)
returns table (user_id uuid, full_name text, plate text, phone text, visitor_id uuid)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_term text := upper(regexp_replace(p_term, '[^a-zA-Z0-9]', '', 'g'));
  v_org uuid := (select me.organization_id from public.profiles me where me.id = auth.uid());
begin
  if public.can_search_plates() is not true then
    raise exception 'Você não tem permissão para buscar placas.' using errcode = '42501';
  end if;
  if v_term is null or length(v_term) < 3 then return; end if;

  return query
  select * from (
    select p.id, coalesce(p.full_name, 'Sem nome'), v.plate, nullif(p.phone, ''), null::uuid
    from public.member_vehicles v join public.profiles p on p.id = v.user_id
    where p.organization_id = v_org
    union all
    select null::uuid, c.full_name, c.plate, c.phone, c.id
    from public.visitor_vehicles c
    where c.organization_id = v_org
  ) cars (member, owner_name, car_plate, owner_phone, visitor)
  where cars.car_plate like '%' || v_term || '%'
  order by cars.car_plate, cars.owner_name
  limit 20;
end $$;

revoke execute on function public.add_visitor_vehicle(text, text, text) from public, anon;
revoke execute on function public.delete_visitor_vehicle(uuid) from public, anon;
revoke execute on function public.search_plates(text) from public, anon;
grant execute on function public.add_visitor_vehicle(text, text, text) to authenticated;
grant execute on function public.delete_visitor_vehicle(uuid) to authenticated;
grant execute on function public.search_plates(text) to authenticated;

commit;
