-- Apply BEFORE publishing the app that saves several plates. The app already online keeps using only "plate".
begin;

-- "plate" stays the first car, and null still means "I have no car".
alter table public.member_vehicles
  add column extra_plates text[] not null default '{}'
  check (
    cardinality(extra_plates) <= 4
    and array_position(extra_plates, null) is null
    and array_to_string(extra_plates || ''::text, ',') ~ '^([A-Z]{3}[0-9][A-Z0-9][0-9]{2},)*$'
  );

-- Same as before, with one result for each of the member's plates.
create or replace function public.search_plates(p_term text)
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
    select p.id, coalesce(p.full_name, 'Sem nome'), car.plate, nullif(p.phone, ''), null::uuid
    from public.member_vehicles v join public.profiles p on p.id = v.user_id
    cross join lateral unnest(array_prepend(v.plate, v.extra_plates)) as car (plate)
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

commit;
