-- =============================================================================
-- Sidecar de verificacao da 20261215131000_canal_mensagem_rpc.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. whatsapp_config_publica devolve as duas colunas novas.
--    Ela e uma FUNCTION com RETURNS TABLE, nao uma view: `information_schema.
--    columns` nunca a enxerga, por isso a contagem vinha 0. As colunas de saida
--    ficam em `pg_proc.proargnames`, que e onde se mede.
SELECT CASE
  WHEN array['canal_mensagem', 'permitir_whatsapp_pessoal'] <@ coalesce(p.proargnames, ARRAY[]::text[]) THEN 'ok'
  ELSE 'FALHOU: whatsapp_config_publica expoe ' || (
         SELECT count(*)::text FROM unnest(coalesce(p.proargnames, ARRAY[]::text[])) g(col)
          WHERE g.col IN ('canal_mensagem', 'permitir_whatsapp_pessoal')
       ) || ' das 2 colunas novas (esperado 2)'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname = 'whatsapp_config_publica';

-- 2. Existe UMA salvar_whatsapp_config, com os 10 parametros (a de 8 saiu).
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' versoes de salvar_whatsapp_config vivas (esperado 1)'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname = 'salvar_whatsapp_config';

-- 2b. A versao viva tem os 10 parametros. O `count(*)` conta VERSOES, nao
--     parametros: comparar com 10 media a coisa errada e reprovava sempre.
SELECT CASE
  WHEN count(*) FILTER (WHERE p.pronargs = 10) = 1 THEN 'ok'
  ELSE 'FALHOU: salvar_whatsapp_config tem ' || coalesce(string_agg(p.pronargs::text, '/'), 'nenhuma versao') || ' parametros (esperado 10)'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname = 'salvar_whatsapp_config';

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
