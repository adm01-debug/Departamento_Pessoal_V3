-- ok so se as FKs tratadas na 20261207100000 passaram a ter indice com a primeira
-- coluna da constraint como prefixo. Reexecuta a consulta 1 da etapa 231 restrita as
-- constraints desta migration.
SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM pg_constraint c
    WHERE c.contype = 'f'
      AND c.connamespace = 'public'::regnamespace
      AND c.conname IN (
        'auditoria_acesso_bancario_user_id_fkey',
        'colaboradores_pin_updated_by_fkey',
        'contrato_assinatura_tokens_created_by_fkey',
        'contrato_assinatura_tokens_empresa_id_fkey',
        'contrato_assinatura_tokens_revogado_por_fkey',
        'contrato_templates_created_by_fkey',
        'contrato_templates_departamento_id_fkey',
        'contrato_token_eventos_ator_id_fkey',
        'contratos_gerados_contrato_anterior_id_fkey',
        'contratos_gerados_gerado_por_fkey',
        'contratos_gerados_template_id_fkey',
        'dp_user_roles_granted_by_fkey',
        'feedbacks_360_aprovacoes_gestor_consolidacao_id_fkey',
        'feedbacks_360_aprovacoes_gestor_feedback_id_fkey',
        'feedbacks_360_operacoes_feedback_id_fkey',
        'ferias_pagamento_confirmado_por_fkey',
        'ferias_coletivas_comunicado_gerado_por_fkey',
        'ferias_programacao_aprovado_gestor_por_fkey',
        'ferias_programacao_aprovado_rh_por_fkey',
        'ferias_programacao_criado_por_fkey',
        'ferias_programacao_periodo_aquisitivo_id_fkey',
        'ferias_programacao_rejeitado_por_fkey',
        'medidas_disciplinares_aprovado_gestor_por_fkey',
        'medidas_disciplinares_aprovado_juridico_por_fkey',
        'medidas_disciplinares_aprovado_rh_por_fkey',
        'medidas_disciplinares_arquivado_por_fkey',
        'medidas_disciplinares_rejeitado_por_fkey',
        'medidas_disciplinares_integracao_colaborador_id_fkey',
        'medidas_disciplinares_workflow_log_ator_id_fkey',
        'recibos_ferias_created_by_fkey',
        'recibos_ferias_updated_by_fkey'
      )
      AND NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1])
  ) THEN 'FALHOU: ainda ha FK tratada sem indice de prefixo'
  WHEN EXISTS (
    SELECT 1 FROM pg_index i
    WHERE i.indexrelid::regclass::text LIKE 'idx\_%'
      AND i.indrelid IN (SELECT oid FROM pg_class WHERE relnamespace = 'public'::regnamespace)
      AND NOT i.indisvalid
  ) THEN 'FALHOU: existe indice INVALID — DROP INDEX CONCURRENTLY e repita'
  ELSE 'OK: as 31 FKs tratadas tem indice de prefixo e nenhum indice ficou invalido'
END;

