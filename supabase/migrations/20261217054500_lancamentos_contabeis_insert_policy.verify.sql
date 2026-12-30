-- Sidecar de 20261217054500_lancamentos_contabeis_insert_policy.sql
-- Contrato: cada SELECT devolve exatamente uma linha; qualquer linha diferente
-- de 'ok' reprova o job "Verificar sidecars das migracoes".

-- a1: RLS continua ligada na tabela.
select case when (
    select c.relrowsecurity
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname = 'lancamentos_contabeis'
  ) then 'ok' else 'FALHOU a1: RLS desligada em public.lancamentos_contabeis' end;

-- a2: a policy de INSERT existe, para authenticated.
select case when exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'lancamentos_contabeis'
       and policyname = 'lancamentos_contabeis_insert_empresa'
       and cmd = 'INSERT'
       and 'authenticated' = any (roles)
  ) then 'ok' else 'FALHOU a2: lancamentos_contabeis_insert_empresa ausente ou nao e INSERT para authenticated' end;

-- a3: o WITH CHECK decide o tenant pela funcao do servidor.
select case when (
    select coalesce(with_check, '') ~ 'pertence_a_empresa'
      from pg_policies
     where schemaname = 'public'
       and tablename = 'lancamentos_contabeis'
       and policyname = 'lancamentos_contabeis_insert_empresa'
  ) then 'ok' else 'FALHOU a3: o WITH CHECK da policy de INSERT nao chama pertence_a_empresa' end;

-- a4: a policy nao decide autorizacao pelo payload do JWT nem aceita tenant nulo.
select case when not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'lancamentos_contabeis'
       and policyname = 'lancamentos_contabeis_insert_empresa'
       and (
            coalesce(with_check, '') ~ 'auth\.jwt'
         or coalesce(with_check, '') ~ 'empresa_id"?\s+IS\s+NULL'
       )
  ) then 'ok' else 'FALHOU a4: a policy de INSERT le auth.jwt() ou admite empresa_id nulo' end;

-- a5: a policy de leitura original continua intacta.
select case when exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename = 'lancamentos_contabeis'
       and cmd = 'SELECT'
       and coalesce(qual, '') ~ 'pertence_a_empresa'
  ) then 'ok' else 'FALHOU a5: a policy de SELECT de lancamentos_contabeis sumiu ou mudou de predicado' end;

-- a6: nada de UPDATE, DELETE ou ALL foi aberto para authenticated.
select case when (
    select count(*) from pg_policies
     where schemaname = 'public'
       and tablename = 'lancamentos_contabeis'
       and cmd in ('UPDATE', 'DELETE', 'ALL')
       and 'authenticated' = any (roles)
  ) = 0 then 'ok' else 'FALHOU a6: apareceu policy de UPDATE/DELETE/ALL para authenticated em lancamentos_contabeis' end;

-- a7: exatamente uma policy de INSERT na tabela (PERMISSIVE soma por OU).
select case when (
    select count(*) from pg_policies
     where schemaname = 'public' and tablename = 'lancamentos_contabeis' and cmd = 'INSERT'
  ) = 1 then 'ok' else 'FALHOU a7: numero de policies de INSERT em lancamentos_contabeis diferente de 1' end;

-- a8: o GRANT de INSERT para authenticated continua existindo (sem ele a policy nao serve de nada).
select case when exists (
    select 1
      from pg_class c, aclexplode(c.relacl) g
     where c.oid = 'public.lancamentos_contabeis'::regclass
       and g.grantee = 'authenticated'::regrole
       and g.privilege_type = 'INSERT'
  ) then 'ok' else 'FALHOU a8: authenticated perdeu o GRANT de INSERT em lancamentos_contabeis' end;

-- a9: a funcao de tenant continua SECURITY DEFINER com search_path fixo.
select case when exists (
    select 1 from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname = 'pertence_a_empresa'
       and p.prosecdef
       and coalesce(array_to_string(p.proconfig, ' '), '') ~ 'search_path'
  ) then 'ok' else 'FALHOU a9: pertence_a_empresa deixou de ser SECURITY DEFINER com search_path fixo' end;

-- a10: plano_contas, a irma lida pela mesma tela, nao ganhou escrita por tabela.
select case when (
    select count(*) from pg_policies
     where schemaname = 'public'
       and tablename = 'plano_contas'
       and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
       and 'authenticated' = any (roles)
  ) = 0 then 'ok' else 'FALHOU a10: plano_contas ganhou policy de escrita para authenticated -- fora do escopo desta migration' end;
