-- =============================================================================
-- Sidecar de verificacao da 20261227160000_gravacoes_que_falhavam.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================
SELECT CASE WHEN count(*) = 7 AND bool_and(prosrc ~ 'audit_log_unified ?\(\s*source_table') AND bool_and(prosrc !~ 'actor_id|entity_type')
            THEN 'ok' ELSE 'FALHOU: funcao de ferias grava a trilha sem a origem ou com coluna que nao existe' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN (
    'programacao_ferias_mover', 'programacao_ferias_aprovar_gestor', 'programacao_ferias_aprovar_rh', 'programacao_ferias_rejeitar',
    'programacao_ferias_converter', 'registrar_pagamento_ferias', 'registrar_comunicado_ferias_coletivas');

SELECT CASE WHEN prosrc LIKE '%Apenas gestor/RH pode mover%' THEN 'ok' ELSE 'FALHOU: mover ferias nao confere o papel' END
  FROM pg_proc WHERE oid = 'public.programacao_ferias_mover(uuid,integer,date)'::regprocedure;

SELECT CASE WHEN bool_or(has_function_privilege('anon', oid, 'EXECUTE')) THEN 'FALHOU: anon executa funcao de ferias' ELSE 'ok' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace
   AND (proname LIKE 'programacao\_ferias\_%' OR proname IN ('registrar_pagamento_ferias', 'registrar_comunicado_ferias_coletivas'));

SELECT CASE WHEN prosrc ~ 'audit_sha256|audit_conformidade|, metadata' THEN 'FALHOU: bater ponto grava em coluna que nao existe' ELSE 'ok' END
  FROM pg_proc WHERE proname = 'registrar_batida_ponto' AND pronamespace = 'public'::regnamespace;

SELECT CASE WHEN count(*) = 2 THEN 'ok' ELSE 'FALHOU: gatilho da decisao do ajuste ausente' END
  FROM pg_trigger WHERE tgenabled = 'O' AND tgname IN ('trg_ajuste_ponto_decisao', 'trg_ajuste_aprovado_vira_batida');

SELECT CASE WHEN count(*) = 4 THEN 'ok' ELSE 'FALHOU: regra de acesso do pedido de ajuste ausente' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'solicitacoes_ajuste_ponto'
   AND policyname IN ('ajuste_ponto_pessoa_cria', 'ajuste_ponto_pessoa_edita_pendente', 'ajuste_ponto_pessoa_apaga_rascunho', 'ajuste_ponto_decisao');

SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: regra do pedido de ajuste com situacao que a tabela nao aceita' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'solicitacoes_ajuste_ponto'
   AND (coalesce(qual, '') || coalesce(with_check, '')) ~ '''(enviado|aprovado|recusado|rascunho)''';

SELECT CASE WHEN has_function_privilege('anon', 'public.promo_colaboradores_publicos()', 'EXECUTE')
              OR has_function_privilege('authenticated', 'public.promo_colaboradores_publicos()', 'EXECUTE')
              OR NOT has_function_privilege('service_role', 'public.promo_colaboradores_publicos()', 'EXECUTE')
            THEN 'FALHOU: diretorio do Gifts com permissao errada' ELSE 'ok' END;

SELECT CASE WHEN has_table_privilege('authenticated', 'public.batidas_ponto', 'INSERT') OR has_table_privilege('authenticated', 'public.batidas_ponto', 'UPDATE')
              OR has_table_privilege('authenticated', 'public.batidas_ponto', 'DELETE') OR has_table_privilege('authenticated', 'public.registros_ponto', 'INSERT')
              OR has_table_privilege('authenticated', 'public.registros_ponto', 'UPDATE') OR has_table_privilege('authenticated', 'public.registros_ponto', 'DELETE')
              OR has_column_privilege('authenticated', 'public.registros_ponto', 'entrada_1', 'UPDATE')
            THEN 'FALHOU: permissao de gravacao do ponto' ELSE 'ok' END;

SELECT CASE WHEN has_column_privilege('authenticated', 'public.registros_ponto', 'aprovado', 'UPDATE')
             AND has_table_privilege('service_role', 'public.batidas_ponto', 'INSERT')
             AND has_function_privilege('authenticated', 'public.corrigir_batida_ponto(uuid,text,time,text)', 'EXECUTE')
             AND NOT has_function_privilege('anon', 'public.corrigir_batida_ponto(uuid,text,time,text)', 'EXECUTE')
             AND NOT has_function_privilege('authenticated', 'public.fn_batida_desconsiderar(uuid,uuid,text)', 'EXECUTE')
             AND NOT has_function_privilege('authenticated', 'public.fn_batida_de_correcao(uuid,uuid,date,time,text,text,jsonb)', 'EXECUTE')
            THEN 'ok' ELSE 'FALHOU: caminho oficial do ponto com permissao errada' END;

SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FALHOU: regra de gravacao do ponto diferente da esperada' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('batidas_ponto', 'registros_ponto') AND cmd <> 'SELECT' AND permissive = 'PERMISSIVE';

SELECT CASE WHEN count(*) = 4 THEN 'ok' ELSE 'FALHOU: consulta conta batida corrigida' END
  FROM pg_views WHERE schemaname = 'public' AND viewname IN ('excecoes_ponto', 'vw_batidas_dia', 'vw_batidas_resumo', 'vw_espelho_ponto_mensal')
   AND definition LIKE '%desconsiderada_em IS NULL%';

SELECT CASE WHEN count(*) = 4 AND bool_and('security_invoker=true' = ANY (reloptions)) THEN 'ok' ELSE 'FALHOU: consulta do ponto sem a regra de quem le' END
  FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname IN ('excecoes_ponto', 'vw_batidas_dia', 'vw_batidas_resumo', 'vw_espelho_ponto_mensal');

SELECT CASE WHEN has_table_privilege('authenticated', 'public.epis_fichas_itens', 'DELETE') OR count(*) <> 3 THEN 'FALHOU: regra do item da ficha de EPI' ELSE 'ok' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'epis_fichas_itens' AND policyname LIKE 'epis\_fichas\_itens\_%';
