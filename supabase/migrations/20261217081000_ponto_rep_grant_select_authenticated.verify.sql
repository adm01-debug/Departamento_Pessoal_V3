-- Sidecar de 20261217081000_ponto_rep_grant_select_authenticated.sql
-- Contrato: cada SELECT devolve exatamente uma linha; qualquer linha diferente
-- de 'ok' reprova o job "Verificar sidecars das migracoes".

-- a1: RLS continua ligada nas duas tabelas.
select case when (
    select count(*) from pg_class c
     where c.relnamespace = 'public'::regnamespace
       and c.relname in ('ponto_rep_dispositivos', 'ponto_rep_funcionarios')
       and c.relrowsecurity
  ) = 2 then 'ok' else 'FALHOU a1: RLS desligada em alguma das duas tabelas de relogio' end;

-- a2: o GRANT de SELECT para authenticated existe nas duas -- este e o defeito.
select case when (
    select count(distinct c.relname)
      from pg_class c, aclexplode(c.relacl) g
     where c.relnamespace = 'public'::regnamespace
       and c.relname in ('ponto_rep_dispositivos', 'ponto_rep_funcionarios')
       and g.grantee = 'authenticated'::regrole
       and g.privilege_type = 'SELECT'
  ) = 2 then 'ok' else 'FALHOU a2: authenticated segue sem GRANT de SELECT em ponto_rep_dispositivos e/ou ponto_rep_funcionarios' end;

-- a3: a policy que justifica o GRANT segue filtrando empresa E papel no servidor.
select case when (
    select count(*) from pg_policies
     where schemaname = 'public'
       and tablename in ('ponto_rep_dispositivos', 'ponto_rep_funcionarios')
       and cmd = 'SELECT'
       and 'authenticated' = any (roles)
       and coalesce(qual, '') ~ 'pertence_a_empresa'
       and coalesce(qual, '') ~ 'has_role'
  ) = 2 then 'ok' else 'FALHOU a3: alguma policy de SELECT deixou de filtrar por pertence_a_empresa e has_role' end;

-- a4: nenhuma policy de SELECT dessas tabelas decide autorizacao pelo JWT.
select case when not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename like 'ponto_rep%'
       and (coalesce(qual, '') || coalesce(with_check, '')) ~ 'auth\.jwt'
  ) then 'ok' else 'FALHOU a4: policy de ponto_rep lendo auth.jwt()' end;

-- a5: nada de escrita para authenticated -- quem grava e a edge com service_role.
select case when not exists (
    select 1 from pg_class c, aclexplode(c.relacl) g
     where c.relnamespace = 'public'::regnamespace
       and c.relname in ('ponto_rep_dispositivos', 'ponto_rep_funcionarios')
       and g.grantee = 'authenticated'::regrole
       and g.privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
  ) then 'ok' else 'FALHOU a5: authenticated ganhou escrita em tabela de relogio -- fora do escopo' end;

-- a6: anon continua sem nenhum acesso.
select case when not exists (
    select 1 from pg_class c, aclexplode(c.relacl) g
     where c.relnamespace = 'public'::regnamespace
       and c.relname like 'ponto_rep%'
       and g.grantee = 'anon'::regrole
  ) then 'ok' else 'FALHOU a6: anon ganhou acesso a alguma tabela de relogio' end;

-- a7: service_role segue com acesso total (a ingestao do coletor depende disso).
select case when (
    select count(distinct c.relname)
      from pg_class c, aclexplode(c.relacl) g
     where c.relnamespace = 'public'::regnamespace
       and c.relname in ('ponto_rep_dispositivos', 'ponto_rep_funcionarios')
       and g.grantee = 'service_role'::regrole
       and g.privilege_type = 'INSERT'
  ) = 2 then 'ok' else 'FALHOU a7: service_role perdeu INSERT em tabela de relogio -- a edge ingest-ponto-rep para de gravar' end;

-- a8: nenhuma policy foi criada ou removida: segue uma por tabela.
select case when not exists (
    select 1 from (
      select tablename, count(*) as n
        from pg_policies
       where schemaname = 'public'
         and tablename in ('ponto_rep_dispositivos', 'ponto_rep_funcionarios')
       group by tablename
    ) d where d.n <> 1
  ) then 'ok' else 'FALHOU a8: numero de policies dessas tabelas deixou de ser 1 por tabela' end;

-- a9: as irmas que ja tinham o GRANT continuam com ele (nada foi revogado).
select case when (
    select count(distinct c.relname)
      from pg_class c, aclexplode(c.relacl) g
     where c.relnamespace = 'public'::regnamespace
       and c.relname in ('ponto_rep_lotes', 'ponto_rep_justificativas')
       and g.grantee = 'authenticated'::regrole
       and g.privilege_type = 'SELECT'
  ) = 2 then 'ok' else 'FALHOU a9: ponto_rep_lotes e/ou ponto_rep_justificativas perderam o GRANT de SELECT' end;

-- a10: as funcoes de autorizacao seguem SECURITY DEFINER com search_path fixo.
select case when (
    select count(*) from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('pertence_a_empresa', 'has_role')
       and p.prosecdef
       and coalesce(array_to_string(p.proconfig, ' '), '') ~ 'search_path'
  ) >= 2 then 'ok' else 'FALHOU a10: pertence_a_empresa e/ou has_role deixaram de ser SECURITY DEFINER com search_path fixo' end;
