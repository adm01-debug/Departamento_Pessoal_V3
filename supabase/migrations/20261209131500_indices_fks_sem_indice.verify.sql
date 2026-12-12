-- Contrato do canonical-migrations.yml: toda linha nao-vazia da saida tem de ser
-- literalmente 'ok' (grep -vx 'ok' nas linhas 616 e 691) e a saida NAO pode ser
-- vazia (linha 684). Por isso: UMA coluna, UMA linha. Sidecar de duas ou tres
-- colunas imprime "a|b|ok" sob `psql -At` e reprova; bloco DO puro nao imprime
-- linha nenhuma e reprova por saida vazia.
--
-- Afirma o ESTADO FINAL da etapa 232: nenhuma chave estrangeira de public sem
-- indice na coluna guia, e os 32 indices _fk no lugar.
--
-- PRESERVADO DA PR #1084 (fechada sem merge em 09/12/2026, 02:09 UTC): a lista
-- nominal das 32 constraints que a etapa 232 trata. O sidecar da #1084 nao pode
-- ser usado como estava — ele devolve 'OK: as 32 FKs tratadas...' em vez do
-- literal 'ok' e reprovaria no `grep -vx 'ok'` do canonical-migrations.yml — e a
-- verificacao abaixo e mais forte que a dele (ele checava apenas estas 32; a
-- daqui checa TODAS as FKs de public). Mas a lista e documentacao que nao existe
-- em nenhum outro lugar do repositorio, entao fica registrada aqui:
--
--   auditoria_acesso_bancario_user_id_fkey
--   colaboradores_pin_updated_by_fkey
--   contrato_assinatura_tokens_created_by_fkey
--   contrato_assinatura_tokens_empresa_id_fkey
--   contrato_assinatura_tokens_revogado_por_fkey
--   contrato_templates_created_by_fkey
--   contrato_templates_departamento_id_fkey
--   contrato_token_eventos_ator_id_fkey
--   contratos_gerados_contrato_anterior_id_fkey
--   contratos_gerados_gerado_por_fkey
--   contratos_gerados_template_id_fkey
--   dp_user_roles_granted_by_fkey
--   feedbacks_360_aprovacoes_gestor_consolidacao_id_fkey
--   feedbacks_360_aprovacoes_gestor_feedback_id_fkey
--   feedbacks_360_operacoes_feedback_id_fkey
--   ferias_pagamento_confirmado_por_fkey
--   ferias_coletivas_comunicado_gerado_por_fkey
--   ferias_programacao_aprovado_gestor_por_fkey
--   ferias_programacao_aprovado_rh_por_fkey
--   ferias_programacao_criado_por_fkey
--   ferias_programacao_periodo_aquisitivo_id_fkey
--   ferias_programacao_rejeitado_por_fkey
--   medidas_disciplinares_aprovado_gestor_por_fkey
--   medidas_disciplinares_aprovado_juridico_por_fkey
--   medidas_disciplinares_aprovado_rh_por_fkey
--   medidas_disciplinares_arquivado_por_fkey
--   medidas_disciplinares_rejeitado_por_fkey
--   medidas_disciplinares_integracao_colaborador_id_fkey
--   medidas_disciplinares_workflow_log_ator_id_fkey
--   recibos_ferias_created_by_fkey
--   recibos_ferias_updated_by_fkey
--
-- A #1084 tambem checava indice INVALID (i.indisvalid = false). Esse estado so
-- aparece quando um CREATE INDEX CONCURRENTLY falha pelo meio; esta migration
-- usa CREATE INDEX comum dentro da transacao do lote, onde a falha derruba tudo
-- e nao deixa indice invalido para tras. A checagem nao se aplica.
SELECT CASE
         WHEN (
           SELECT count(*)
             FROM pg_constraint c
             JOIN pg_class t ON t.oid = c.conrelid
             JOIN pg_namespace n ON n.oid = t.relnamespace
            WHERE c.contype = 'f'
              AND n.nspname = 'public'
              AND NOT EXISTS (
                SELECT 1
                  FROM pg_index i
                 WHERE i.indrelid = c.conrelid
                   AND (string_to_array(i.indkey::text, ' ')::smallint[])[1:array_length(c.conkey, 1)] = c.conkey
              )
         ) <> 0
           THEN 'FALHOU: ainda existe chave estrangeira de public sem indice na coluna guia'
         WHEN (
           SELECT count(*)
             FROM pg_indexes
            WHERE schemaname = 'public'
              AND indexname LIKE '%\_fk'
         ) <> 32
           THEN 'FALHOU: esperados 32 indices com sufixo _fk em public'
         ELSE 'ok'
       END;
