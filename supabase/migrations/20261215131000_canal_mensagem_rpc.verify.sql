-- =============================================================================
-- Sidecar de verificacao da 20261215131000_canal_mensagem_rpc.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. whatsapp_config_publica devolve as duas colunas novas.
SELECT CASE
  WHEN count(*) = 2 THEN 'ok'
  ELSE 'FALHOU: whatsapp_config_publica expoe ' || count(*)::text || ' das 2 colunas novas (esperado 2)'
END
  FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'whatsapp_config_publica'
   AND column_name IN ('canal_mensagem', 'permitir_whatsapp_pessoal');

-- 2. Existe UMA salvar_whatsapp_config, com os 10 parametros (a de 8 saiu).
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' versoes de salvar_whatsapp_config vivas (esperado 1)'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname = 'salvar_whatsapp_config';

SELECT CASE
  WHEN count(*) = 10 THEN 'ok'
  ELSE 'FALHOU: salvar_whatsapp_config tem ' || count(*)::text || ' parametros (esperado 10)'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname = 'salvar_whatsapp_config' AND p.pronargs = 10;

-- 3. anon continua sem acesso (QA-042 preservado).
SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN ('salvar_whatsapp_config', 'whatsapp_config_publica')
       AND (has_function_privilege('anon', p.oid, 'EXECUTE'))
  ) THEN 'ok'
  ELSE 'FALHOU: anon ainda executa RPC de whatsapp_config'
END;
