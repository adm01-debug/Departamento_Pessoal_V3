-- Indices para as FKs que o catalogo mostrou sem indice de prefixo (etapa 232, achado DB-07).
--
-- Fonte: docs/agentes/catalogo-indices-2026-12.md (consulta 1, leitura do catalogo em 2026-12-07).
-- 31 constraints em 16 tabelas. Cada linha corresponde a uma FK sem indice cujo
-- indkey[0] seja a primeira coluna da FK — sem ele, apagar ou atualizar a linha-pai
-- varre a tabela-filha inteira.
--
-- CONCURRENTLY e obrigatorio: sem ele o CREATE INDEX toma SHARE lock e trava escrita
-- durante a criacao, e isto roda em producao. Como CONCURRENTLY nao pode rodar dentro
-- de transacao, este arquivo NAO tem BEGIN/COMMIT e usa uma instrucao por linha.
-- Se um CREATE INDEX CONCURRENTLY falhar pela metade o Postgres deixa um indice
-- INVALID: rode DROP INDEX CONCURRENTLY <nome>; pelo mesmo fluxo e repita.
--
-- auditoria_acesso_bancario_user_id_fkey  (tabela com 16384 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_auditoria_acesso_bancario_user_id ON public.auditoria_acesso_bancario (user_id);
-- colaboradores_pin_updated_by_fkey  (tabela com 16384 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_colaboradores_pin_updated_by ON public.colaboradores_pin (updated_by);
-- contrato_assinatura_tokens_created_by_fkey  (tabela com 57344 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_assinatura_tokens_created_by ON public.contrato_assinatura_tokens (created_by);
-- contrato_assinatura_tokens_empresa_id_fkey  (tabela com 57344 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_assinatura_tokens_empresa_id ON public.contrato_assinatura_tokens (empresa_id);
-- contrato_assinatura_tokens_revogado_por_fkey  (tabela com 57344 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_assinatura_tokens_revogado_por ON public.contrato_assinatura_tokens (revogado_por);
-- contrato_templates_created_by_fkey  (tabela com 81920 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_templates_created_by ON public.contrato_templates (created_by);
-- contrato_templates_departamento_id_fkey  (tabela com 81920 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_templates_departamento_id ON public.contrato_templates (departamento_id);
-- contrato_token_eventos_ator_id_fkey  (tabela com 40960 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contrato_token_eventos_ator_id ON public.contrato_token_eventos (ator_id);
-- contratos_gerados_contrato_anterior_id_fkey  (tabela com 57344 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contratos_gerados_contrato_anterior_id ON public.contratos_gerados (contrato_anterior_id);
-- contratos_gerados_gerado_por_fkey  (tabela com 57344 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contratos_gerados_gerado_por ON public.contratos_gerados (gerado_por);
-- contratos_gerados_template_id_fkey  (tabela com 57344 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contratos_gerados_template_id ON public.contratos_gerados (template_id);
-- dp_user_roles_granted_by_fkey  (tabela com 40960 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_dp_user_roles_granted_by ON public.dp_user_roles (granted_by);
-- feedbacks_360_aprovacoes_gestor_consolidacao_id_fkey  (tabela com 65536 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_feedbacks_360_aprovacoes_gestor_consolidacao_id ON public.feedbacks_360_aprovacoes_gestor (consolidacao_id);
-- feedbacks_360_aprovacoes_gestor_feedback_id_fkey  (tabela com 65536 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_feedbacks_360_aprovacoes_gestor_feedback_id ON public.feedbacks_360_aprovacoes_gestor (feedback_id);
-- feedbacks_360_operacoes_feedback_id_fkey  (tabela com 65536 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_feedbacks_360_operacoes_feedback_id ON public.feedbacks_360_operacoes (feedback_id);
-- ferias_pagamento_confirmado_por_fkey  (tabela com 212992 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_pagamento_confirmado_por ON public.ferias (pagamento_confirmado_por);
-- ferias_coletivas_comunicado_gerado_por_fkey  (tabela com 24576 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_coletivas_comunicado_gerado_por ON public.ferias_coletivas (comunicado_gerado_por);
-- ferias_programacao_aprovado_gestor_por_fkey  (tabela com 57344 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_programacao_aprovado_gestor_por ON public.ferias_programacao (aprovado_gestor_por);
-- ferias_programacao_aprovado_rh_por_fkey  (tabela com 57344 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_programacao_aprovado_rh_por ON public.ferias_programacao (aprovado_rh_por);
-- ferias_programacao_criado_por_fkey  (tabela com 57344 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_programacao_criado_por ON public.ferias_programacao (criado_por);
-- ferias_programacao_periodo_aquisitivo_id_fkey  (tabela com 57344 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_programacao_periodo_aquisitivo_id ON public.ferias_programacao (periodo_aquisitivo_id);
-- ferias_programacao_rejeitado_por_fkey  (tabela com 57344 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ferias_programacao_rejeitado_por ON public.ferias_programacao (rejeitado_por);
-- medidas_disciplinares_aprovado_gestor_por_fkey  (tabela com 65536 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_aprovado_gestor_por ON public.medidas_disciplinares (aprovado_gestor_por);
-- medidas_disciplinares_aprovado_juridico_por_fkey  (tabela com 65536 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_aprovado_juridico_por ON public.medidas_disciplinares (aprovado_juridico_por);
-- medidas_disciplinares_aprovado_rh_por_fkey  (tabela com 65536 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_aprovado_rh_por ON public.medidas_disciplinares (aprovado_rh_por);
-- medidas_disciplinares_arquivado_por_fkey  (tabela com 65536 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_arquivado_por ON public.medidas_disciplinares (arquivado_por);
-- medidas_disciplinares_rejeitado_por_fkey  (tabela com 65536 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_rejeitado_por ON public.medidas_disciplinares (rejeitado_por);
-- medidas_disciplinares_integracao_colaborador_id_fkey  (tabela com 32768 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_integracao_colaborador_id ON public.medidas_disciplinares_integracao (colaborador_id);
-- medidas_disciplinares_workflow_log_ator_id_fkey  (tabela com 24576 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_medidas_disciplinares_workflow_log_ator_id ON public.medidas_disciplinares_workflow_log (ator_id);
-- recibos_ferias_created_by_fkey  (tabela com 32768 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_recibos_ferias_created_by ON public.recibos_ferias (created_by);
-- recibos_ferias_updated_by_fkey  (tabela com 32768 bytes)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_recibos_ferias_updated_by ON public.recibos_ferias (updated_by);

