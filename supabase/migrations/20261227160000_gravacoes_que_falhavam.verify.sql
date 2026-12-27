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
