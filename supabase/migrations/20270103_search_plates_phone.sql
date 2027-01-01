-- Apply BEFORE publishing the app with the WhatsApp button. The app already online ignores the new column.
-- Same rules as before; the result now includes the phone so the owner can be called.
begin;

drop function public.search_plates(text);

create function public.search_plates(p_term text)
returns table (user_id uuid, full_name text, plate text, phone text)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_term text := upper(regexp_replace(p_term, '[^a-zA-Z0-9]', '', 'g'));
begin
  if public.can_search_plates() is not true then
    raise exception 'Você não tem permissão para buscar placas.' using errcode = '42501';
  end if;
  if v_term is null or length(v_term) < 3 then return; end if;

  return query
  select p.id, coalesce(p.full_name, 'Sem nome'), v.plate, nullif(p.phone, '')
  from public.member_vehicles v join public.profiles p on p.id = v.user_id
  where v.plate like '%' || v_term || '%'
    and p.organization_id = (select me.organization_id from public.profiles me where me.id = auth.uid())
  order by v.plate, 2
  limit 20;
end $$;

revoke execute on function public.search_plates(text) from public, anon;
grant execute on function public.search_plates(text) to authenticated;

commit;
