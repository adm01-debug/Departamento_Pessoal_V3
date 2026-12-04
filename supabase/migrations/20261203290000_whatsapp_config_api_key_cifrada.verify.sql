-- Verificação da QA-042 — rodar depois de aplicar a migração.
SELECT 'colunas' AS o_que,
       count(*) AS achou,
       'api_key e api_key_encrypted' AS esperado
  FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'whatsapp_config'
   AND column_name IN ('api_key', 'api_key_encrypted');

SELECT 'chave_ainda_em_claro' AS o_que, count(*) AS achou
  FROM public.whatsapp_config
 WHERE api_key IS NOT NULL AND length(api_key) > 0;

SELECT 'chave_sem_cifra' AS o_que, count(*) AS achou
  FROM public.whatsapp_config
 WHERE (api_key IS NOT NULL AND length(api_key) > 0)
   AND api_key_encrypted IS NULL;

SELECT 'browser_le_api_key' AS o_que, count(*) AS achou
  FROM information_schema.column_privileges
 WHERE table_schema = 'public' AND table_name = 'whatsapp_config'
   AND column_name IN ('api_key', 'api_key_encrypted')
   AND grantee IN ('anon', 'authenticated')
   AND privilege_type IN ('SELECT', 'INSERT', 'UPDATE');
