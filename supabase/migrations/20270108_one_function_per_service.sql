-- Independent of the app version: apply at any time.
-- The app hides who already serves at the same service, but two leaders may choose at the same moment.
-- A double shift inserts both services in one statement, so a conflict in either refuses both.
create function public.refuse_second_function_at_service()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  person uuid;
  taken record;
begin
  select user_id into person from public.department_members where id = new.member_id;
  if person is null then return new; end if;

  -- Makes a simultaneous insert for this person and day wait, and then see this row.
  perform pg_advisory_xact_lock(hashtextextended(person::text || new.schedule_date::text, 0));

  select p.full_name, d.name as department, f.name as function_name, s.name as service into taken
  from public.rosters r
  join public.department_members m on m.id = r.member_id
  join public.departments d on d.id = r.department_id
  join public.department_functions f on f.id = r.function_id
  join public.service_days s on s.id = r.service_day_id
  join public.profiles p on p.id = m.user_id
  where m.user_id = person
    and r.schedule_date = new.schedule_date
    and r.service_day_id = new.service_day_id
    -- The app replaces a cell by inserting before deleting, so the same function may repeat for a moment.
    and r.function_id <> new.function_id
  limit 1;

  if found then
    raise exception '% já está na escala de % (%) em %.', taken.full_name, taken.department, taken.function_name, taken.service;
  end if;
  return new;
end;
$$;
revoke execute on function public.refuse_second_function_at_service() from public, anon, authenticated;

create trigger rosters_one_function_per_service
before insert on public.rosters
for each row execute function public.refuse_second_function_at_service();
