-- Sidecar de verificacao da 20260101031000_trilha_sem_segredo_e_tabela_nova.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- 1) O gatilho existe, e antes da exclusao, em toda tabela que interessa e tambem nas criadas depois.
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: tabela sem gatilho de trilha: ' || string_agg(c.relname, ', ') END
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
 WHERE c.relkind = 'r' AND NOT c.relispartition
   AND c.relname <> ALL (ARRAY['rate_limits','ciencia_rate_limits','login_rate_limits','idempotency_keys',
     'govbr_auth_state','webauthn_challenges','colaboradores_pin_origem','query_telemetry','metricas_processamento','registros_excluidos'])
   AND NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 'zz_exclusao_logica' AND g.tgtype::int & 8 = 8);

-- 2) Tabela que guarda credencial entra na trilha com 'sem_conteudo'.
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: credencial gravada com conteudo: ' || string_agg(c.relname, ', ') END
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
  LEFT JOIN pg_trigger g ON g.tgrelid = c.oid AND g.tgname = 'zz_exclusao_logica'
 WHERE c.relkind = 'r' AND NOT c.relispartition
   AND EXISTS (SELECT 1 FROM information_schema.columns k
                WHERE k.table_schema = 'public' AND k.table_name = c.relname
                  AND k.column_name ~* '(token|secret|segredo|senha|password|api_key|private_key)')
   AND coalesce(g.tgnargs, 0) <> 1;

-- 3) A funcao nunca grava segredo: recorta por nome de coluna mesmo sem marca na tabela.
SELECT CASE WHEN pg_get_functiondef('public.arquivar_registro_excluido()'::regprocedure) ~ 'token\|secret\|segredo\|senha\|password\|api_key\|private_key'
            THEN 'ok' ELSE 'FALHOU: a funcao nao confere nome de coluna' END;

-- 4) Ninguem sem servico consegue chamar a funcao.
SELECT CASE WHEN NOT has_function_privilege('authenticated', 'public.arquivar_registro_excluido()', 'EXECUTE')
             AND NOT has_function_privilege('anon', 'public.arquivar_registro_excluido()', 'EXECUTE')
            THEN 'ok' ELSE 'FALHOU: arquivar_registro_excluido aberta' END;

-- 5) O padrao do trigger de regimento existe (20261229124000 terminou com a trilha).
SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.sst_regimento_papel'::regclass AND tgname = 'zz_exclusao_logica')
            THEN 'ok' ELSE 'FALHOU: tabela nova ainda sem trilha' END;
