-- =============================================================================
-- Sidecar de verificacao da 20261228120000_funcoes_que_falhavam_ao_ler.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================
SELECT CASE WHEN count(*) = 2 THEN 'ok' ELSE 'FALHOU: regimento sem conferir o papel na empresa' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace
   AND proname IN ('sst_regimento_pendentes_lista', 'sst_regimento_notificar_pendentes')
   AND prosrc LIKE '%pode_gerir_rh(p_empresa_id)%' AND prosrc NOT LIKE '%super_admin%';

SELECT CASE WHEN count(*) = 3 THEN 'ok' ELSE 'FALHOU: link cancelado ainda e aceito' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace
   AND proname IN ('contrato_consultar_por_token', 'contrato_assinar_por_token', 'contrato_preview_url_por_token')
   AND prosrc LIKE '%v_tok.revogado_em IS NOT NULL%';

SELECT CASE WHEN prosrc LIKE '%html_final%' AND prosrc NOT LIKE '%create_signed_url%' THEN 'ok'
            ELSE 'FALHOU: previa do contrato ainda pede endereco de arquivo' END
  FROM pg_proc WHERE oid = 'public.contrato_preview_url_por_token(text,text)'::regprocedure;

SELECT CASE WHEN prosrc LIKE '%WITH movidas AS%' AND prosrc NOT LIKE '%session_replication_role%' THEN 'ok'
            ELSE 'FALHOU: arquivo da auditoria apaga sem confirmar a copia' END
  FROM pg_proc WHERE oid = 'public.maintenance_archive_old_audit(integer,integer)'::regprocedure;

SELECT CASE
  WHEN has_function_privilege('anon', 'public.sst_regimento_pendentes_lista(uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.sst_regimento_notificar_pendentes(uuid)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.contrato_estender_expiracao(uuid,integer)', 'EXECUTE')
    THEN 'FALHOU: anon executa funcao de RH'
  WHEN has_function_privilege('authenticated', 'public.maintenance_archive_old_audit(integer,integer)', 'EXECUTE')
    THEN 'FALHOU: usuario comum muda a auditoria de lugar'
  WHEN NOT has_function_privilege('anon', 'public.contrato_consultar_por_token(text)', 'EXECUTE')
    THEN 'FALHOU: quem recebe o link nao consegue abrir'
  ELSE 'ok' END;
