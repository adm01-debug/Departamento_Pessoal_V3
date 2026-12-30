-- Sidecar da 20261217040000_admin_list_pii_alerts.sql.
-- Contrato: cada SELECT devolve exatamente uma linha; qualquer linha diferente
-- de "ok" reprova o verify.

-- a1: a funcao existe com a assinatura exata.
select case when to_regprocedure('public.admin_list_pii_alerts(uuid, integer, integer)') is not null
            then 'ok' else 'FALHOU a1: admin_list_pii_alerts(uuid,integer,integer) ausente' end;

-- a2: e SECURITY DEFINER (precisa ser, a tabela nao tem policy nenhuma).
select case when coalesce((select p.prosecdef from pg_proc p
                           where p.oid = to_regprocedure('public.admin_list_pii_alerts(uuid, integer, integer)')), false)
            then 'ok' else 'FALHOU a2: admin_list_pii_alerts deveria ser SECURITY DEFINER' end;

-- a3: search_path fixo (SECURITY DEFINER sem search_path e vetor de injecao).
select case when exists (
         select 1 from pg_proc p, unnest(coalesce(p.proconfig, array[]::text[])) as c
         where p.oid = to_regprocedure('public.admin_list_pii_alerts(uuid, integer, integer)')
           and c like 'search\_path=%'
       ) then 'ok' else 'FALHOU a3: admin_list_pii_alerts sem search_path fixo' end;

-- a4: authenticated executa (sem isso a tela nao le nada).
select case when has_function_privilege('authenticated',
              to_regprocedure('public.admin_list_pii_alerts(uuid, integer, integer)'), 'EXECUTE')
            then 'ok' else 'FALHOU a4: authenticated sem EXECUTE em admin_list_pii_alerts' end;

-- a5: anon NAO executa (trilha de PII nunca e publica).
select case when has_function_privilege('anon',
              to_regprocedure('public.admin_list_pii_alerts(uuid, integer, integer)'), 'EXECUTE')
            then 'FALHOU a5: anon nao deveria executar admin_list_pii_alerts' else 'ok' end;

-- a6: PUBLIC NAO executa.
select case when exists (
         select 1 from pg_proc p, aclexplode(p.proacl) ac
         where p.oid = to_regprocedure('public.admin_list_pii_alerts(uuid, integer, integer)')
           and ac.grantee = 0 and ac.privilege_type = 'EXECUTE'
       ) then 'FALHOU a6: PUBLIC com EXECUTE em admin_list_pii_alerts' else 'ok' end;

-- a7: a guarda de autorizacao esta no corpo (admin global OU gestor do tenant).
select case when (select p.prosrc from pg_proc p
                  where p.oid = to_regprocedure('public.admin_list_pii_alerts(uuid, integer, integer)'))
                 like '%user_can_manage_tenant_storage%'
            then 'ok' else 'FALHOU a7: admin_list_pii_alerts sem a guarda de tenant no corpo' end;

-- a8: a tabela de origem segue na denylist do gateway pelo lado do banco, ou
-- seja, continua sem policy: a RPC e o unico caminho de leitura.
select case when (select count(*) from pg_policies
                  where schemaname = 'public' and tablename = 'pii_access_alerts') = 0
            then 'ok' else 'FALHOU a8: pii_access_alerts ganhou policy; revisar o caminho de leitura' end;

-- a9: a consulta que a funcao faz resolve (colunas e tipos batem).
select case when (
         select count(*) from (
           select a.id, a.user_id, a.empresa_id, a.tabela, a.acao, a.janela, a.total_registros, a.created_at
           from public.pii_access_alerts a
           where a.janela >= now() - make_interval(days => 90)
         ) q
       ) >= 0 then 'ok' else 'FALHOU a9' end;
