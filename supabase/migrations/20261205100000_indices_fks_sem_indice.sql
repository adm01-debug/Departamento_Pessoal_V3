-- Etapa 232 do QA (DB-07): 31 chaves estrangeiras de public sem indice na coluna guiada.
-- Medido no canonico em 2026-12-07 por pg_constraint x pg_index (a migration nao e fonte
-- da verdade: a etapa 231 mostrou que listar por migration inflava o achado em 5x).
--
-- Cada CREATE INDEX CONCURRENTLY toma SHARE UPDATE EXCLUSIVE, que nao bloqueia escrita;
-- sem CONCURRENTLY seria SHARE lock e a tabela ficaria travada para gravacao durante a
-- criacao. Por isso: uma linha por comando e SEM BEGIN/COMMIT -- CONCURRENTLY nao roda
-- dentro de transacao.
--
-- Se algum falhar no meio, o Postgres deixa o indice INVALID e ele nao e usado pelo
-- planner. Saida: DROP INDEX CONCURRENTLY <nome>; e repita.
--
-- Nome idx_<tabela>_<coluna>_fk para nao colidir com os lotes anteriores, que usaram
-- idx_<tabela>_<coluna> e por isso criaram duplicados (etapa 233).

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_auditoria_acesso_bancario_user_id_fk ON public.auditoria_acesso_bancario (user_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_colaboradores_pin_updated_by_fk ON public.colaboradores_pin (updated_by);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_assinatura_tokens_created_by_fk ON public.contrato_assinatura_tokens (created_by);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_assinatura_tokens_empresa_id_fk ON public.contrato_assinatura_tokens (empresa_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_assinatura_tokens_revogado_por_fk ON public.contrato_assinatura_tokens (revogado_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_templates_created_by_fk ON public.contrato_templates (created_by);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_templates_departamento_id_fk ON public.contrato_templates (departamento_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_token_eventos_ator_id_fk ON public.contrato_token_eventos (ator_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contratos_gerados_contrato_anterior_id_fk ON public.contratos_gerados (contrato_anterior_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contratos_gerados_gerado_por_fk ON public.contratos_gerados (gerado_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contratos_gerados_template_id_fk ON public.contratos_gerados (template_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_dp_user_roles_granted_by_fk ON public.dp_user_roles (granted_by);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_feedbacks_360_aprovacoes_gestor_consolidacao_id_fk ON public.feedbacks_360_aprovacoes_gestor (consolidacao_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_feedbacks_360_aprovacoes_gestor_feedback_id_fk ON public.feedbacks_360_aprovacoes_gestor (feedback_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_feedbacks_360_operacoes_feedback_id_fk ON public.feedbacks_360_operacoes (feedback_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_pagamento_confirmado_por_fk ON public.ferias (pagamento_confirmado_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_coletivas_comunicado_gerado_por_fk ON public.ferias_coletivas (comunicado_gerado_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_programacao_aprovado_gestor_por_fk ON public.ferias_programacao (aprovado_gestor_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_programacao_aprovado_rh_por_fk ON public.ferias_programacao (aprovado_rh_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_programacao_criado_por_fk ON public.ferias_programacao (criado_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_programacao_periodo_aquisitivo_id_fk ON public.ferias_programacao (periodo_aquisitivo_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_programacao_rejeitado_por_fk ON public.ferias_programacao (rejeitado_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_aprovado_gestor_por_fk ON public.medidas_disciplinares (aprovado_gestor_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_aprovado_juridico_por_fk ON public.medidas_disciplinares (aprovado_juridico_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_aprovado_rh_por_fk ON public.medidas_disciplinares (aprovado_rh_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_arquivado_por_fk ON public.medidas_disciplinares (arquivado_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_rejeitado_por_fk ON public.medidas_disciplinares (rejeitado_por);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_integracao_colaborador_id_fk ON public.medidas_disciplinares_integracao (colaborador_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_workflow_log_ator_id_fk ON public.medidas_disciplinares_workflow_log (ator_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_recibos_ferias_created_by_fk ON public.recibos_ferias (created_by);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_recibos_ferias_updated_by_fk ON public.recibos_ferias (updated_by);
