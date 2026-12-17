-- =============================================================================
-- Traz `v_audit_events_unified` de volta para o fim do lote canonico.
--
-- Run 50144415689 (17/12/2026): o lote do canonico e UMA transacao, e o
-- `CREATE OR REPLACE VIEW public.v_audit_events_unified` da
-- 20260912141000_versiona_orfas_dp_tabelas_views.sql (posicao 94 de 132)
-- segura lock nas 8 tabelas-fonte. O sistema de regras de dependencia de view
-- do PostgreSQL trava, alem das fontes, as tabelas que referenciam as fontes
-- por trigger -- e `public.ferias` entra por `ferias_exigir_vinculo_ativo()`,
-- que le `public.colaboradores`.
--
-- Resultado: quando a 20261215150000 (posicao 124) executa
--     DROP TRIGGER IF EXISTS trg_colaboradores_publicar_evento ON public.colaboradores;
-- o AccessExclusiveLock em `colaboradores` (19353) espera o trigger de
-- `ferias`, que espera o AccessShareLock que a view ja segura em
-- `ferias_audit_log` (20208): deadlock detectado e o lote inteiro aborta.
-- Os dois OIDs batem com o DETAIL do erro.
--
-- Correcao: a parte da 20260912141000 que recria essa view foi removida de la
-- e vem aqui, com o MESMO corpo e os MESMOS grants. Aqui ela e a ultima
-- migration do lote, entao nenhuma migration posterior precisa mais soltar
-- trigger em tabela auditada, e nao ha ciclo para o detector achar.
--
-- O que NAO muda: a view e exatamente a mesma (`security_invoker = true`,
-- mesmo UNION ALL de 8 fontes), os grants sao os mesmos, e as 6 views orfas
-- que a 20260912141000 cria continuam sendo criadas la. Nenhum dado e tocado.
-- Reexecutavel: CREATE OR REPLACE VIEW + GRANT idempotentes.
--
-- Rollback: nao aplicavel isoladamente -- esta migration e o apendice da
-- 20260912141000; reverter o lote devolve a view ao estado anterior.
-- =============================================================================

CREATE OR REPLACE VIEW public.v_audit_events_unified
WITH (security_invoker = true) AS
SELECT 'audit_log'::text AS source_table, tabela AS entidade, registro_id::text AS entidade_id, acao, user_id, dados_anteriores, dados_novos, created_at
  FROM public.audit_log
UNION ALL
SELECT 'audit_logs'::text AS source_table, entity AS entidade, entity_id AS entidade_id, action AS acao, user_id, old_values AS dados_anteriores, new_values AS dados_novos, created_at
  FROM public.audit_logs
UNION ALL
SELECT 'auditoria'::text AS source_table, entidade, entidade_id, acao, usuario_id AS user_id, dados_anteriores, dados_novos, created_at
  FROM public.auditoria
UNION ALL
SELECT 'auditoria_logs'::text AS source_table, entidade::text AS entidade, entidade_id::text AS entidade_id, acao::text AS acao, user_id, dados_anteriores, dados_novos, created_at
  FROM public.auditoria_logs
UNION ALL
SELECT 'ferias_audit_log'::text AS source_table, entidade_tipo AS entidade, entidade_id::text AS entidade_id, acao, usuario_id AS user_id, dados_anteriores, dados_novos, created_at
  FROM public.ferias_audit_log
UNION ALL
SELECT 'premiacoes_auditoria'::text AS source_table, entidade_tipo AS entidade, entidade_id::text AS entidade_id, acao, usuario_id AS user_id, dados_anteriores, dados_novos, created_at
  FROM public.premiacoes_auditoria
UNION ALL
SELECT 'ponto_auditoria'::text AS source_table, tabela_nome AS entidade, registro_id::text AS entidade_id, acao, usuario_id AS user_id, dados_anteriores, dados_novos, created_at
  FROM public.ponto_auditoria
UNION ALL
SELECT 'folha_auditoria'::text AS source_table, 'folha_pagamento'::text AS entidade, folha_id::text AS entidade_id, tipo_evento AS acao, criado_por AS user_id, NULL::jsonb AS dados_anteriores, detalhes AS dados_novos, created_at
  FROM public.folha_auditoria;

-- Grants da view: os mesmos que a 20260912141000 concedia (authenticated e
-- service_role, nada para anon nem PUBLIC -- a 20260912143019 revoga desses
-- dois e conceder aqui seria dar e tirar). REVOKE antes para o replay nao
-- depender do estado anterior.
REVOKE ALL ON public.v_audit_events_unified FROM PUBLIC, anon;
GRANT SELECT ON public.v_audit_events_unified TO authenticated;
GRANT ALL ON public.v_audit_events_unified TO service_role;
