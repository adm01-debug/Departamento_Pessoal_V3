-- =============================================================================
-- Sidecar de verificacao da 20261227130000_guardar_tudo_expurgos_recusam.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: funcao de expurgo sem a recusa: ' || string_agg(f, ', ') END
  FROM unnest(ARRAY[
    'public.run_lgpd_purge(boolean)',
    'public.purge_old_records(text,integer,integer,boolean)',
    'public.purge_audit_log_old(integer)',
    'public.dp_telemetria_purgar(timestamptz)',
    'public.purgar_ferias_reconciliacao_logs_antigos()'
  ]) AS f
 WHERE to_regprocedure(f) IS NULL
    OR pg_get_functiondef(to_regprocedure(f)) NOT LIKE '%Expurgo desligado%';

SELECT CASE WHEN EXISTS (
  SELECT 1 FROM pg_trigger
   WHERE tgrelid = 'public.colaboradores'::regclass AND tgname = 'trigger_lgpd_limpeza_desligamento'
) THEN 'FALHOU: desligar ainda agenda anonimizacao' ELSE 'ok' END;

SELECT CASE WHEN pg_get_functiondef('public.qa154_encerrar_empresa(uuid,text,uuid)'::regprocedure)
              LIKE '%INSERT INTO public.user_empresas_arquivo%DELETE FROM public.user_empresas %'
            THEN 'ok' ELSE 'FALHOU: encerrar empresa nao arquiva os vinculos antes de revogar' END;

SELECT CASE
  WHEN NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.user_empresas_arquivo'::regclass)
    THEN 'FALHOU: arquivo de vinculos sem RLS'
  WHEN has_table_privilege('anon', 'public.user_empresas_arquivo', 'SELECT')
    THEN 'FALHOU: anon le o arquivo de vinculos'
  WHEN has_table_privilege('authenticated', 'public.user_empresas_arquivo', 'INSERT')
    OR has_table_privilege('authenticated', 'public.user_empresas_arquivo', 'UPDATE')
    OR has_table_privilege('authenticated', 'public.user_empresas_arquivo', 'DELETE')
    THEN 'FALHOU: authenticated altera o arquivo de vinculos'
  ELSE 'ok' END;
