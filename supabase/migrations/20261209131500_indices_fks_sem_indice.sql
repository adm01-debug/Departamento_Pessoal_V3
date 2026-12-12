-- Etapa 232 do QA (DB-07): indice na coluna guia de cada chave estrangeira de
-- public que nao tinha nenhum.
--
-- PROCEDENCIA. O corpo desta migration e o da PR #1049
-- (supabase/migrations/20261205100000_indices_fks_sem_indice.sql, blob
-- 62f8f6bc3b3fe75d), medido por aquele agente no canonico em 07/12/2026 via
-- pg_constraint x pg_index. Reconferido ao vivo em 09/12/2026, com a mesma
-- consulta: as 31 FKs sem indice sao EXATAMENTE as 31 daquela lista -- nem uma
-- a mais, nem uma a menos (comm -3 entre as duas listas: vazio nos dois lados).
-- A PR #1084 cobre as mesmas 31 FKs com o esquema de nome idx_<tabela>_<coluna>,
-- sem o sufixo. As duas sao mutuamente redundantes e, porque os nomes diferem,
-- `IF NOT EXISTS` nao protege: mergear as duas criaria 62 indices, 31 pares
-- redundantes, em silencio. Fica o esquema com sufixo _fk, por dois motivos
-- objetivos: (a) `SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND
-- indexname LIKE '%\_fk'` = 0 hoje, ou seja, nao colide com nenhum dos 1397
-- indices de public; (b) o sufixo torna esta auditoria re-executavel, que e o
-- que faltou ao lote da etapa 233 -- ele usou idx_<tabela>_<coluna> e foi assim
-- que nasceram os 22 pares duplicados que a 20261209130100 remove.
--
-- SEM CONCURRENTLY, DE PROPOSITO. A PR #1049 usa CREATE INDEX CONCURRENTLY e
-- documenta que por isso nao pode haver BEGIN/COMMIT no arquivo. Esta correto
-- para psql manual e ERRADO para este repositorio: o canonical-migrations.yml
-- aplica o lote inteiro dentro de um unico wrapper -- `BEGIN; \i ...; ROLLBACK;`
-- no dry-run (linha 592) e `BEGIN; ... COMMIT;` no apply (linha 653), os dois com
-- ON_ERROR_STOP=1. CREATE INDEX CONCURRENTLY nao roda dentro de bloco de
-- transacao: o Postgres levanta "cannot run inside a transaction block" e, com
-- ON_ERROR_STOP, isso aborta AS 45 MIGRATIONS DO LOTE, nao so esta. Por isso as
-- quatro PRs da familia (#1048, #1049, #1084, #1085) sao inaplicaveis como
-- estao, por mais correta que seja a analise de indices de cada uma.
-- Trocar CONCURRENTLY por DDL simples nao custa nada aqui: a maior das 24
-- tabelas envolvidas e login_attempts, com 4.241 linhas e 2.576 kB no total
-- (as outras 23 vao de 16 kB a 984 kB), medido em 09/12/2026. O SHARE lock dura
-- milissegundos, e em troca o lote volta a ser atomico -- exatamente o que o
-- comentario da linha 579 do workflow pede, depois de 4 migrations terem ficado
-- no canonico sem entrada no ledger no run 45595150531.


CREATE INDEX IF NOT EXISTS idx_auditoria_acesso_bancario_user_id_fk ON public.auditoria_acesso_bancario (user_id);
CREATE INDEX IF NOT EXISTS idx_colaboradores_pin_updated_by_fk ON public.colaboradores_pin (updated_by);
CREATE INDEX IF NOT EXISTS idx_contrato_assinatura_tokens_created_by_fk ON public.contrato_assinatura_tokens (created_by);
CREATE INDEX IF NOT EXISTS idx_contrato_assinatura_tokens_empresa_id_fk ON public.contrato_assinatura_tokens (empresa_id);
CREATE INDEX IF NOT EXISTS idx_contrato_assinatura_tokens_revogado_por_fk ON public.contrato_assinatura_tokens (revogado_por);
CREATE INDEX IF NOT EXISTS idx_contrato_templates_created_by_fk ON public.contrato_templates (created_by);
CREATE INDEX IF NOT EXISTS idx_contrato_templates_departamento_id_fk ON public.contrato_templates (departamento_id);
CREATE INDEX IF NOT EXISTS idx_contrato_token_eventos_ator_id_fk ON public.contrato_token_eventos (ator_id);
CREATE INDEX IF NOT EXISTS idx_contratos_gerados_contrato_anterior_id_fk ON public.contratos_gerados (contrato_anterior_id);
CREATE INDEX IF NOT EXISTS idx_contratos_gerados_gerado_por_fk ON public.contratos_gerados (gerado_por);
CREATE INDEX IF NOT EXISTS idx_contratos_gerados_template_id_fk ON public.contratos_gerados (template_id);
CREATE INDEX IF NOT EXISTS idx_dp_user_roles_granted_by_fk ON public.dp_user_roles (granted_by);
CREATE INDEX IF NOT EXISTS idx_feedbacks_360_aprovacoes_gestor_consolidacao_id_fk ON public.feedbacks_360_aprovacoes_gestor (consolidacao_id);
CREATE INDEX IF NOT EXISTS idx_feedbacks_360_aprovacoes_gestor_feedback_id_fk ON public.feedbacks_360_aprovacoes_gestor (feedback_id);
CREATE INDEX IF NOT EXISTS idx_feedbacks_360_operacoes_feedback_id_fk ON public.feedbacks_360_operacoes (feedback_id);
CREATE INDEX IF NOT EXISTS idx_ferias_pagamento_confirmado_por_fk ON public.ferias (pagamento_confirmado_por);
CREATE INDEX IF NOT EXISTS idx_ferias_coletivas_comunicado_gerado_por_fk ON public.ferias_coletivas (comunicado_gerado_por);
CREATE INDEX IF NOT EXISTS idx_ferias_programacao_aprovado_gestor_por_fk ON public.ferias_programacao (aprovado_gestor_por);
CREATE INDEX IF NOT EXISTS idx_ferias_programacao_aprovado_rh_por_fk ON public.ferias_programacao (aprovado_rh_por);
CREATE INDEX IF NOT EXISTS idx_ferias_programacao_criado_por_fk ON public.ferias_programacao (criado_por);
CREATE INDEX IF NOT EXISTS idx_ferias_programacao_periodo_aquisitivo_id_fk ON public.ferias_programacao (periodo_aquisitivo_id);
CREATE INDEX IF NOT EXISTS idx_ferias_programacao_rejeitado_por_fk ON public.ferias_programacao (rejeitado_por);
CREATE INDEX IF NOT EXISTS idx_medidas_disciplinares_aprovado_gestor_por_fk ON public.medidas_disciplinares (aprovado_gestor_por);
CREATE INDEX IF NOT EXISTS idx_medidas_disciplinares_aprovado_juridico_por_fk ON public.medidas_disciplinares (aprovado_juridico_por);
CREATE INDEX IF NOT EXISTS idx_medidas_disciplinares_aprovado_rh_por_fk ON public.medidas_disciplinares (aprovado_rh_por);
CREATE INDEX IF NOT EXISTS idx_medidas_disciplinares_arquivado_por_fk ON public.medidas_disciplinares (arquivado_por);
CREATE INDEX IF NOT EXISTS idx_medidas_disciplinares_rejeitado_por_fk ON public.medidas_disciplinares (rejeitado_por);
CREATE INDEX IF NOT EXISTS idx_medidas_disciplinares_integracao_colaborador_id_fk ON public.medidas_disciplinares_integracao (colaborador_id);
CREATE INDEX IF NOT EXISTS idx_medidas_disciplinares_workflow_log_ator_id_fk ON public.medidas_disciplinares_workflow_log (ator_id);
CREATE INDEX IF NOT EXISTS idx_recibos_ferias_created_by_fk ON public.recibos_ferias (created_by);
CREATE INDEX IF NOT EXISTS idx_recibos_ferias_updated_by_fk ON public.recibos_ferias (updated_by);

-- 32a: a FK de public.outbox_entregas (destino) -> evento_destinos(nome) nao estava nas
-- 31 medidas em 07/12/2026 porque a tabela nasce na 20261207130000_promo_eventos_kit.sql,
-- ANTERIOR a esta no lote: antes dela o objeto nem existe. A PK (evento_id, destino) cobre
-- evento_id como coluna guia, nao destino. Medido na replica PG16 do canonico em 12/12/2026:
-- sem esta linha o sidecar reprova o lote inteiro ("ainda existe chave estrangeira de public
-- sem indice na coluna guia"), e o defeito so aparece na ordem real do lote.
CREATE INDEX IF NOT EXISTS idx_outbox_entregas_destino_fk ON public.outbox_entregas (destino);

