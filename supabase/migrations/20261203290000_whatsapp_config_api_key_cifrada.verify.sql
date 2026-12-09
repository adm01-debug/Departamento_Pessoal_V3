-- Verificação da QA-042 — rodar depois de aplicar a migração. SELECT puro: devolve 'ok'
-- ou a primeira falha (qualquer valor diferente de 'ok' reprova o sidecar no CI).
SELECT CASE
  WHEN (SELECT count(*)
          FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'whatsapp_config'
           AND column_name IN ('api_key', 'api_key_encrypted')) <> 2
    THEN 'FALHOU: whatsapp_config sem as colunas api_key e api_key_encrypted'
  WHEN (SELECT count(*)
          FROM public.whatsapp_config
         WHERE api_key IS NOT NULL AND length(api_key) > 0
           AND api_key_encrypted IS NULL) > 0
    THEN 'FALHOU: ha api_key em claro sem a copia cifrada'
  WHEN (SELECT count(*)
          FROM information_schema.column_privileges
         WHERE table_schema = 'public' AND table_name = 'whatsapp_config'
           AND column_name IN ('api_key', 'api_key_encrypted')
           AND grantee IN ('anon', 'authenticated')
           AND privilege_type IN ('SELECT', 'INSERT', 'UPDATE')) > 0
    THEN 'FALHOU: o browser (anon/authenticated) ainda acessa a coluna da chave'
  WHEN to_regprocedure('public.whatsapp_config_publica()') IS NULL
    THEN 'FALHOU: funcao whatsapp_config_publica() ausente'
  ELSE 'ok'
END AS veredito;
