-- =============================================================================
-- Sidecar de verificacao da 20261215130000_canal_mensagem_zapp.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. whatsapp_config ganhou o canal, com o default que preserva a operacao.
SELECT CASE
  WHEN count(*) = 2 THEN 'ok'
  ELSE 'FALHOU: whatsapp_config tem ' || count(*)::text || ' das 2 colunas novas (esperado 2)'
END
  FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'whatsapp_config'
   AND column_name IN ('canal_mensagem', 'permitir_whatsapp_pessoal');

-- 2. O CHECK do canal existe e barra valor fora da lista.
SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'whatsapp_config_canal_mensagem_check'
       AND conrelid = 'public.whatsapp_config'::regclass
  ) THEN 'ok'
  ELSE 'FALHOU: constraint whatsapp_config_canal_mensagem_check ausente'
END;

-- 3. Nenhuma linha existente ficou sem canal valido.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' linhas de whatsapp_config com canal_mensagem fora da lista'
END
  FROM public.whatsapp_config
 WHERE canal_mensagem NOT IN ('zapp', 'evolution', 'auto');

-- 4. times ganhou a referencia de grupo.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: times.grupo_key ausente'
END
  FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'times' AND column_name = 'grupo_key';
