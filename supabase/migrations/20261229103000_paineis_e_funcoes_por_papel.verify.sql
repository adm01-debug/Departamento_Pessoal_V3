-- Sidecar de verificacao da 20261229103000_paineis_e_funcoes_por_papel.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(*) = 3 AND bool_and('security_invoker=true' = ANY (reloptions)) AND bool_and(pg_get_viewdef(oid) LIKE '%is_admin(%')
            THEN 'ok' ELSE 'FALHOU: painel tecnico sem a conferencia de papel' END
  FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname IN ('dp_security_advisors', 'dp_slow_queries', 'v_slow_queries_top50');

SELECT CASE WHEN count(*) = 10 AND bool_and(prosecdef) AND bool_and(prosrc LIKE '%COALESCE(public.pode_gerir_rh(%')
            THEN 'ok' ELSE 'FALHOU: funcao sem a conferencia de papel e empresa' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN (
    'admissao_anexar_documento_rh', 'assinar_aviso_ferias', 'contrato_gerar_token_assinatura', 'sst_regimento_publicar', 'next_cnab_sequencial', 'notificar_divergencias_afdt',
    'sugerir_proxima_medida', 'sst_cat_dashboard', 'admin_list_pii_access', 'admin_list_pii_alerts');

SELECT CASE WHEN bool_or(has_function_privilege('anon', oid, 'EXECUTE')) THEN 'FALHOU: visitante executa funcao de pessoa' ELSE 'ok' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN (
    'admissao_anexar_documento_rh', 'assinar_aviso_ferias', 'contrato_gerar_token_assinatura', 'sst_regimento_publicar', 'next_cnab_sequencial', 'notificar_divergencias_afdt',
    'sugerir_proxima_medida', 'sst_cat_dashboard', 'admin_list_pii_access', 'admin_list_pii_alerts');
