-- =============================================================================
-- Sidecar de verificacao da 20261227135000_vinculos_voltam_e_arquivo_nao_se_apaga.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================
SELECT CASE WHEN count(*) = 5 THEN 'ok' ELSE 'FALHOU: gatilho ausente ou desligado' END
  FROM pg_trigger
 WHERE tgenabled = 'O' AND tgname IN (
   'trg_user_empresas_arquivo_protege', 'trg_user_empresas_arquivo_protege_truncate', 'trg_departamento_mesma_empresa',
   'trg_empresa_reativada_devolve_vinculos', 'trg_vinculo_criado_baixa_arquivo');

SELECT CASE
  WHEN has_table_privilege('service_role', 'public.user_empresas_arquivo', 'DELETE')
    OR has_table_privilege('service_role', 'public.user_empresas_arquivo', 'UPDATE')
    OR has_table_privilege('service_role', 'public.user_empresas_arquivo', 'TRUNCATE')
    THEN 'FALHOU: a chave de servico altera o arquivo de vinculos'
  ELSE 'ok' END;

SELECT CASE
  WHEN has_function_privilege('anon', 'public.qa154_reativar_empresa(uuid)', 'EXECUTE')
    THEN 'FALHOU: anon reativa empresa'
  WHEN has_function_privilege('authenticated', 'public.fn_devolver_vinculos_empresa(uuid,timestamptz)', 'EXECUTE')
    OR has_function_privilege('service_role', 'public.fn_devolver_vinculos_empresa(uuid,timestamptz)', 'EXECUTE')
    THEN 'FALHOU: devolucao de vinculos exposta'
  WHEN has_function_privilege('anon', 'public.fn_vinculo_criado_baixa_arquivo()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.fn_vinculo_criado_baixa_arquivo()', 'EXECUTE')
    THEN 'FALHOU: baixa do arquivo exposta'
  WHEN NOT has_function_privilege('authenticated', 'public.qa154_reativar_empresa(uuid)', 'EXECUTE')
    THEN 'FALHOU: administrador nao consegue reativar'
  WHEN (SELECT prosrc FROM pg_proc WHERE oid = 'public.qa154_reativar_empresa(uuid)'::regprocedure) NOT LIKE '%is_admin(v_uid)%'
    THEN 'FALHOU: reativar nao confere administrador'
  ELSE 'ok' END;
