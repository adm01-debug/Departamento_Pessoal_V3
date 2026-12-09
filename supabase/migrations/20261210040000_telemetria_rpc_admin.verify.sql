-- Contrato do canonical-migrations.yml: UMA coluna, UMA linha, valor 'ok'.
--
-- Afirma o ESTADO FINAL da etapa 236, pelos cinco lados:
--   (a) as duas funcoes existem com a assinatura que o front chama;
--   (b) as duas sao SECURITY DEFINER com search_path fixado (sem isso, uma
--       funcao definer e sequestravel por schema no caminho de busca);
--   (c) `authenticated` executa as duas e `anon` nao executa nenhuma;
--   (d) o corpo das duas ainda correlaciona papel E tenant -- is_admin e
--       pertence_a_empresa; se um refactor tirar a checagem, o sidecar reprova
--       antes de a funcao virar porta aberta sobre uma tabela service-role;
--   (e) a tabela public.query_telemetry CONTINUA sem privilegio para
--       `authenticated`: a etapa 236 abre a porta pela funcao, nunca pela mesa.
SELECT CASE
         WHEN to_regprocedure('public.dp_telemetria_listar(timestamptz,timestamptz,text,integer)') IS NULL
           THEN 'FALHOU: public.dp_telemetria_listar(timestamptz,timestamptz,text,integer) ausente'
         WHEN to_regprocedure('public.dp_telemetria_purgar(timestamptz)') IS NULL
           THEN 'FALHOU: public.dp_telemetria_purgar(timestamptz) ausente'
         WHEN (
           SELECT count(*)
             FROM pg_proc p
            WHERE p.oid IN (
                    to_regprocedure('public.dp_telemetria_listar(timestamptz,timestamptz,text,integer)')::oid,
                    to_regprocedure('public.dp_telemetria_purgar(timestamptz)')::oid
                  )
              AND p.prosecdef
              AND array_to_string(coalesce(p.proconfig, ARRAY[]::text[]), ',') LIKE '%search_path%'
         ) <> 2
           THEN 'FALHOU: funcao de telemetria sem SECURITY DEFINER ou sem search_path fixado'
         WHEN NOT (
           has_function_privilege('authenticated', to_regprocedure('public.dp_telemetria_listar(timestamptz,timestamptz,text,integer)')::oid, 'EXECUTE')
           AND has_function_privilege('authenticated', to_regprocedure('public.dp_telemetria_purgar(timestamptz)')::oid, 'EXECUTE')
         )
           THEN 'FALHOU: authenticated nao executa as funcoes de telemetria'
         WHEN has_function_privilege('anon', to_regprocedure('public.dp_telemetria_listar(timestamptz,timestamptz,text,integer)')::oid, 'EXECUTE')
           OR has_function_privilege('anon', to_regprocedure('public.dp_telemetria_purgar(timestamptz)')::oid, 'EXECUTE')
           THEN 'FALHOU: anon executa funcao de telemetria'
         WHEN (
           SELECT count(*)
             FROM pg_proc p
            WHERE p.oid IN (
                    to_regprocedure('public.dp_telemetria_listar(timestamptz,timestamptz,text,integer)')::oid,
                    to_regprocedure('public.dp_telemetria_purgar(timestamptz)')::oid
                  )
              AND p.prosrc LIKE '%is_admin%'
              AND p.prosrc LIKE '%pertence_a_empresa%'
         ) <> 2
           THEN 'FALHOU: funcao de telemetria sem is_admin e pertence_a_empresa no corpo'
         WHEN has_table_privilege('authenticated', 'public.query_telemetry', 'SELECT')
           OR has_table_privilege('authenticated', 'public.query_telemetry', 'DELETE')
           OR has_table_privilege('anon', 'public.query_telemetry', 'SELECT')
           THEN 'FALHOU: public.query_telemetry deixou de ser service-role e virou leitura direta'
         ELSE 'ok'
       END;
