-- Already applied to the live database.
-- ETAPA 1: rodar ANTES de publicar o app novo. Só acrescenta; o app atual continua funcionando.
begin;

-- Um pedido pendente por pessoa. Aprovar ou recusar apaga o pedido.
create table public.department_join_requests (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete cascade,
  function_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.department_join_requests enable row level security;
revoke all on public.department_join_requests from anon, authenticated;
grant select, insert, delete on public.department_join_requests to authenticated;

create policy "Ver proprio pedido ou do departamento que lidera"
on public.department_join_requests for select to authenticated
using (user_id = auth.uid() or public.is_admin()
  or public.is_department_leader_or_ancestor(department_id, auth.uid()));

create policy "Pedir a propria entrada"
on public.department_join_requests for insert to authenticated
with check (user_id = auth.uid());

create policy "Cancelar ou recusar pedido"
on public.department_join_requests for delete to authenticated
using (user_id = auth.uid() or public.is_admin()
  or public.is_department_leader_or_ancestor(department_id, auth.uid()));

-- Aprovar: inclui a pessoa e as funções pedidas de uma vez só.
create function public.approve_join_request(p_user_id uuid, p_department_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_functions uuid[];
  v_member uuid;
begin
  if not (public.is_admin() or public.is_department_leader_or_ancestor(p_department_id, auth.uid())) then
    raise exception 'Você não tem permissão para aprovar este pedido.' using errcode = '42501';
  end if;

  delete from public.department_join_requests
  where user_id = p_user_id and department_id = p_department_id
  returning function_ids into v_functions;
  if not found then
    raise exception 'Este pedido não existe mais.';
  end if;

  insert into public.department_members (user_id, department_id, dept_role)
  values (p_user_id, p_department_id, 'member')
  on conflict (user_id, department_id) do update set updated_at = now()
  returning id into v_member;

  insert into public.member_functions (member_id, function_id)
  select v_member, f.id from public.department_functions f
  where f.department_id = p_department_id and f.id = any(v_functions)
  on conflict do nothing;
end $$;

-- Contatos: cada campo só aparece para quem pode ver; para os demais vem vazio.
create function public.profile_contacts(p_user_ids uuid[])
returns table (id uuid, email text, phone text, birth_date date)
language sql stable security definer set search_path = '' as $$
  with me as materialized (
    select auth.uid() as uid, public.is_admin() as admin,
      exists (select 1 from public.department_leaders l where l.user_id = auth.uid()) as leader
  ), people as (
    select m.user_id, m.department_id from public.department_members m
    union
    select l.user_id, l.department_id from public.department_leaders l
  ), mine as materialized (
    select department_id from people where user_id = auth.uid()
  )
  select p.id,
    -- email: a própria pessoa, líderes e admin/master
    case when p.id = me.uid or me.admin or me.leader then p.email end,
    -- telefone: a própria pessoa, admin/master, colegas do mesmo departamento e líderes acima dele
    case when p.id = me.uid or me.admin or exists (
      select 1 from people x where x.user_id = p.id and (
        x.department_id in (select department_id from mine)
        or (me.leader and public.is_department_leader_or_ancestor(x.department_id, me.uid)))
    ) then p.phone end,
    -- nascimento: só a própria pessoa
    case when p.id = me.uid then p.birth_date end
  from public.profiles p cross join me
  where p.id = any(p_user_ids)
$$;

revoke execute on function public.approve_join_request(uuid, uuid) from public, anon;
revoke execute on function public.profile_contacts(uuid[]) from public, anon;
grant execute on function public.approve_join_request(uuid, uuid) to authenticated;
grant execute on function public.profile_contacts(uuid[]) to authenticated;

commit;
