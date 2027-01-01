-- Apply BEFORE publishing the app that edits visitors' cars. Only adds a function.
begin;

create function public.update_visitor_vehicle(p_id uuid, p_full_name text, p_phone text, p_plate text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.can_search_plates() is not true then
    raise exception 'Você não tem permissão para editar carros.' using errcode = '42501';
  end if;
  update public.visitor_vehicles v
  set full_name = btrim(p_full_name), phone = p_phone, plate = p_plate
  where v.id = p_id
    and v.organization_id = (select p.organization_id from public.profiles p where p.id = auth.uid());
  if not found then
    raise exception 'Este carro não existe mais.' using errcode = 'P0002';
  end if;
end $$;

revoke execute on function public.update_visitor_vehicle(uuid, text, text, text) from public, anon;
grant execute on function public.update_visitor_vehicle(uuid, text, text, text) to authenticated;

commit;
