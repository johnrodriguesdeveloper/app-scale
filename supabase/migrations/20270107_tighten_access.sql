-- Independent of the app version: apply at any time.
begin;

-- 1. Visitors without a login read and write nothing. Login, signup and password recovery do not use these tables.
revoke all on all tables in schema public from anon;
alter default privileges for role postgres in schema public revoke all on tables from anon;
-- The app never needs these, and row level security does not cover truncate.
revoke truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges for role postgres in schema public revoke truncate, references, trigger on tables from authenticated;

-- 2. Left over from a first version: it refers to columns that no longer exist and answered without a login.
drop function public.get_available_members_by_function(uuid, uuid, uuid, date);

-- 3. Only triggers call these.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_availability_routine_history() from public, anon, authenticated;

-- 4. A fixed search path, so these always use the intended tables.
alter function public.is_admin() set search_path = '';
alter function public.is_master() set search_path = '';
alter function public.is_department_leader_or_ancestor(uuid, uuid) set search_path = '';
alter function public.handle_new_user() set search_path = '';
alter function public.set_availability_updated_at() set search_path = '';
alter function public.update_updated_at_column() set search_path = '';

-- 5. Anyone can create an account, so a login alone does not show the church's people and schedules.
create function public.is_in_a_department()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.department_members where user_id = auth.uid())
    or exists (select 1 from public.department_leaders where user_id = auth.uid())
    or public.is_admin()
$$;
revoke execute on function public.is_in_a_department() from public, anon;
grant execute on function public.is_in_a_department() to authenticated;

drop policy "Profiles are viewable by everyone" on public.profiles;
drop policy "Ver perfis da mesma organizacao" on public.profiles;
drop policy "Ver perfis publicos" on public.profiles;
drop policy "Admin ve tudo" on public.profiles;
drop policy "Ver proprio perfil" on public.profiles;
create policy "Ver proprio perfil e, em uma equipe, os demais" on public.profiles for select to authenticated
using (id = (select auth.uid()) or (select public.is_in_a_department()));

drop policy "Ver todos os membros" on public.department_members;
drop policy "Ver membros da igreja" on public.department_members;
create policy "Ver membros estando em uma equipe" on public.department_members for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_in_a_department()));

drop policy "Todos podem ver funcoes" on public.member_functions;
create policy "Ver funcoes dos membros estando em uma equipe" on public.member_functions for select to authenticated
using ((select public.is_in_a_department()));

drop policy "Todos podem ver escalas" on public.rosters;
drop policy "Ver escalas" on public.rosters;
create policy "Ver escalas estando em uma equipe" on public.rosters for select to authenticated
using ((select public.is_in_a_department()));

-- 6. Availability is for the person, the leaders above them and admins.
create function public.led_user_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  with recursive led as (
    select department_id as id from public.department_leaders where user_id = auth.uid()
    union
    select d.id from public.departments d join led on d.parent_id = led.id
  )
  select distinct m.user_id from public.department_members m join led on led.id = m.department_id
$$;
revoke execute on function public.led_user_ids() from public, anon;
grant execute on function public.led_user_ids() to authenticated;

drop policy "Ver excecoes de todos" on public.availability_exceptions;
drop policy "Admins veem excecoes" on public.availability_exceptions;
drop policy "Gerenciar minhas excecoes" on public.availability_exceptions;
create policy "Ver excecoes proprias ou de quem lidera" on public.availability_exceptions for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()) or user_id in (select public.led_user_ids()));

drop policy "Ver rotina de todos" on public.availability_routine;
drop policy "Admins veem rotinas" on public.availability_routine;
drop policy "Gerenciar minha rotina" on public.availability_routine;
create policy "Ver rotina propria ou de quem lidera" on public.availability_routine for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()) or user_id in (select public.led_user_ids()));

-- 7. The server sends a request to this address, so it must belong to a browser's notification service.
alter table public.push_subscriptions add constraint push_subscriptions_known_service check (
  endpoint ~ '^https://([a-z0-9-]+\.)+(googleapis\.com|google\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
);

commit;
