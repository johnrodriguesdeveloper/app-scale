-- ETAPA 2: rodar DEPOIS que o app novo estiver no ar. Fecha os acessos antigos.
-- Versões antigas do app deixam de concluir cadastro e de mostrar perfil, equipe e emails.
begin;

-- Ninguém mais entra sozinho em um departamento: só com aprovação ou incluído por líder/admin.
drop policy "Usuarios entram em departamentos" on public.department_members;
drop policy "Usuarios podem entrar em departamentos" on public.department_members;
drop policy "Membro escolhe as proprias funcoes no cadastro" on public.member_functions;

-- Email, telefone e nascimento só pela função profile_contacts.
revoke select on public.profiles from anon, authenticated;
grant select (id, user_id, organization_id, org_role, full_name, avatar_url, created_at, updated_at)
  on public.profiles to authenticated;

commit;
