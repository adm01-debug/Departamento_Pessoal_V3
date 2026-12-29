-- =============================================================================
-- Sidecar de verificacao da 20261228093000_rubricas_de_ferias.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================
SELECT CASE WHEN prosrc LIKE '%to_char(v_ferias.data_inicio, ''YYYY-MM'')%' AND prosrc LIKE '%WHERE origem_ferias_id IS NOT NULL DO UPDATE%' THEN 'ok'
            ELSE 'FALHOU: rubricas de ferias com competencia ou chave que a tabela nao aceita' END
  FROM pg_proc WHERE oid = 'public.gerar_rubricas_ferias(uuid)'::regprocedure;

SELECT CASE WHEN has_function_privilege('anon', 'public.gerar_rubricas_ferias(uuid)', 'EXECUTE') THEN 'FALHOU: anon gera rubrica' ELSE 'ok' END;
