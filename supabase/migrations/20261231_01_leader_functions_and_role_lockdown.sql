-- Already applied to the live database.
create policy "Líderes gerenciam funcoes do departamento"
on public.department_functions
for all
to authenticated
using (public.is_department_leader_or_ancestor(department_id, auth.uid()))
with check (public.is_department_leader_or_ancestor(department_id, auth.uid()));

begin;

-- 1. Ninguém muda o próprio papel (org_role): só estes campos ficam editáveis.
revoke insert, update on public.profiles from anon, authenticated;
grant update (full_name, phone, birth_date, avatar_url, organization_id)
  on public.profiles to authenticated;

-- 2. Esta regra confia em is_leader, que a própria pessoa preenche ao entrar
--    em um departamento. Nenhum registro usa o campo hoje.
drop policy "Apenas lideres gerenciam escalas" on public.rosters;

-- 3. Funções de membros: admin, líder do departamento, ou a própria pessoa
--    ao se cadastrar (só inclusão, só funções do departamento dela).
drop policy "Lideres gerenciam funcoes" on public.member_functions;

create policy "Admins gerenciam funcoes de membros"
on public.member_functions for all to authenticated
using (public.is_admin()) with check (public.is_admin());

create policy "Líderes gerenciam funcoes de membros"
on public.member_functions for all to authenticated
using (exists (
  select 1 from public.department_members dm
  where dm.id = member_functions.member_id
    and public.is_department_leader_or_ancestor(dm.department_id, auth.uid())
))
with check (exists (
  select 1 from public.department_members dm
  where dm.id = member_functions.member_id
    and public.is_department_leader_or_ancestor(dm.department_id, auth.uid())
));

create policy "Membro escolhe as proprias funcoes no cadastro"
on public.member_functions for insert to authenticated
with check (exists (
  select 1 from public.department_members dm
  join public.department_functions df on df.department_id = dm.department_id
  where dm.id = member_functions.member_id
    and dm.user_id = auth.uid()
    and df.id = member_functions.function_id
));

commit;
