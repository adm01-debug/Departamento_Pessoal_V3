-- Sidecar de 20261217060000_configuracoes_delete_policy.sql
-- Contrato: cada SELECT devolve exatamente uma linha; qualquer linha diferente
-- de 'ok' reprova o job "Verificar sidecars das migracoes".

-- a1: RLS continua ligada nas duas tabelas.
select case when (
    select count(*) from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relname in ('configuracoes', 'config_alertas_indicadores')
       and c.relrowsecurity
  ) = 2 then 'ok' else 'FALHOU a1: RLS desligada em configuracoes e/ou config_alertas_indicadores' end;

-- a2: as duas policies de DELETE existem, para authenticated.
select case when (
    select count(*) from pg_policies
     where schemaname = 'public'
       and policyname in ('configuracoes_delete_admin', 'config_alertas_indicadores_delete_admin')
       and cmd = 'DELETE'
       and 'authenticated' = any (roles)
  ) = 2 then 'ok' else 'FALHOU a2: faltam policies de DELETE para authenticated em configuracoes/config_alertas_indicadores' end;

-- a3: as duas decidem o papel pela funcao do servidor.
select case when (
    select count(*) from pg_policies
     where schemaname = 'public'
       and policyname in ('configuracoes_delete_admin', 'config_alertas_indicadores_delete_admin')
       and coalesce(qual, '') ~ 'is_admin'
  ) = 2 then 'ok' else 'FALHOU a3: alguma policy de DELETE nao chama is_admin' end;

-- a4: nenhuma das duas le autorizacao do payload do JWT.
select case when not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and policyname in ('configuracoes_delete_admin', 'config_alertas_indicadores_delete_admin')
       and (coalesce(qual, '') || coalesce(with_check, '')) ~ 'auth\.jwt'
  ) then 'ok' else 'FALHOU a4: policy de DELETE lendo auth.jwt()' end;

-- a5: as policies de UPDATE por is_admin, que servem de referencia, continuam de pe.
select case when (
    select count(*) from pg_policies
     where schemaname = 'public'
       and tablename in ('configuracoes', 'config_alertas_indicadores')
       and cmd = 'UPDATE'
       and 'authenticated' = any (roles)
       and coalesce(qual, '') ~ 'is_admin'
  ) = 2 then 'ok' else 'FALHOU a5: sumiu alguma policy de UPDATE por is_admin' end;

-- a6: as policies de INSERT continuam de pe (o fluxo criar->excluir precisa das duas pontas).
select case when (
    select count(*) from pg_policies
     where schemaname = 'public'
       and tablename in ('configuracoes', 'config_alertas_indicadores')
       and cmd = 'INSERT'
       and 'authenticated' = any (roles)
  ) = 2 then 'ok' else 'FALHOU a6: sumiu alguma policy de INSERT' end;

-- a7: exatamente uma policy de DELETE por tabela (PERMISSIVE soma por OU).
select case when not exists (
    select 1 from (
      select tablename, count(*) as n
        from pg_policies
       where schemaname = 'public'
         and tablename in ('configuracoes', 'config_alertas_indicadores')
         and cmd = 'DELETE'
       group by tablename
    ) d where d.n <> 1
  ) then 'ok' else 'FALHOU a7: alguma das duas tabelas ficou com numero de policies de DELETE diferente de 1' end;

-- a8: nada de ALL para authenticated (seria mais largo do que o pedido).
select case when (
    select count(*) from pg_policies
     where schemaname = 'public'
       and tablename in ('configuracoes', 'config_alertas_indicadores')
       and cmd = 'ALL'
       and 'authenticated' = any (roles)
  ) = 0 then 'ok' else 'FALHOU a8: apareceu policy ALL para authenticated nas tabelas de configuracao' end;

-- a9: o GRANT de DELETE para authenticated continua existindo nas duas.
select case when (
    select count(distinct c.relname)
      from pg_class c, aclexplode(c.relacl) g
     where c.relnamespace = 'public'::regnamespace
       and c.relname in ('configuracoes', 'config_alertas_indicadores')
       and g.grantee = 'authenticated'::regrole
       and g.privilege_type = 'DELETE'
  ) = 2 then 'ok' else 'FALHOU a9: authenticated perdeu o GRANT de DELETE em alguma das duas tabelas' end;

-- a10: is_admin continua SECURITY DEFINER com search_path fixo.
select case when exists (
    select 1 from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = 'is_admin'
       and p.prosecdef
       and coalesce(array_to_string(p.proconfig, ' '), '') ~ 'search_path'
  ) then 'ok' else 'FALHOU a10: is_admin deixou de ser SECURITY DEFINER com search_path fixo' end;

-- a11: a leitura de configuracoes continua restrita a admin (a tabela guarda vapid_private_key).
select case when exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'configuracoes'
       and cmd = 'SELECT'
       and coalesce(qual, '') ~ 'is_admin'
  ) then 'ok' else 'FALHOU a11: a policy de SELECT de configuracoes deixou de exigir is_admin' end;
