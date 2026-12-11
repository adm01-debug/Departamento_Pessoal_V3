-- Verificação da QA-042 — rodar depois de aplicar a migração.
--
-- CONTRATO DE SAIDA (.github/workflows/canonical-migrations.yml, steps de dry-run,
-- apply e verify): o gate aplica `grep -vx 'ok'` sobre a saida do sidecar -- QUALQUER
-- linha nao-vazia diferente do literal `ok` reprova o lote inteiro, e saida vazia
-- tambem reprova. Logo: UM statement de assercao, UMA coluna, UMA linha.
-- A versao anterior tinha quatro SELECTs de diagnostico (`colunas|2|...`,
-- `chave_ainda_em_claro|0`, `chave_sem_cifra|0`, `browser_le_api_key|0`) e NENHUMA
-- assercao: reprovava o lote inteiro pelas quatro linhas e, ainda assim, nao
-- provava invariante alguma -- qualquer valor passaria pelo olho humano.
-- Agora as contagens viram RAISE NOTICE (saem no log do job, fora da saida
-- capturada por `\o`; o command tag `DO` e filtrado pelo gate desde a PR #1380) e as
-- tres invariantes que a migration de fato garante viram assercao:
--   1. as duas colunas existem;
--   2. nenhuma linha tem chave em claro sem a cifra correspondente (o backfill da
--      migration, linhas 39-43, cobre exatamente esse conjunto);
--   3. nem `api_key` nem `api_key_encrypted` tem SELECT/INSERT/UPDATE para
--      anon/authenticated (o REVOKE de tabela + GRANT por coluna, linhas 50-62).
-- `chave_ainda_em_claro` fica como NOTICE de proposito: a migration mantem a coluna
-- `api_key` e NAO promete que ela esteja vazia -- promete que exista a cifra.
DO $diag$
DECLARE
  colunas int;
  em_claro bigint;
BEGIN
  SELECT count(*) INTO colunas
    FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'whatsapp_config'
     AND column_name IN ('api_key', 'api_key_encrypted');
  SELECT count(*) INTO em_claro
    FROM public.whatsapp_config
   WHERE api_key IS NOT NULL AND length(api_key) > 0;
  RAISE NOTICE 'QA-042: % de 2 colunas presentes, % linha(s) com api_key em claro (cifra conferida na assercao)', colunas, em_claro;
END
$diag$;

SELECT CASE
         WHEN (
           SELECT count(*) FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'whatsapp_config'
              AND column_name IN ('api_key', 'api_key_encrypted')
         ) <> 2 THEN 'FALHOU: whatsapp_config nao tem api_key e api_key_encrypted'
         WHEN EXISTS (
           SELECT 1 FROM public.whatsapp_config
            WHERE api_key IS NOT NULL AND length(api_key) > 0
              AND api_key_encrypted IS NULL
         ) THEN 'FALHOU: chave em claro sem cifra correspondente'
         WHEN EXISTS (
           SELECT 1 FROM information_schema.column_privileges
            WHERE table_schema = 'public' AND table_name = 'whatsapp_config'
              AND column_name IN ('api_key', 'api_key_encrypted')
              AND grantee IN ('anon', 'authenticated')
              AND privilege_type IN ('SELECT', 'INSERT', 'UPDATE')
         ) THEN 'FALHOU: anon/authenticated ainda alcanca a coluna do segredo'
         ELSE 'ok'
       END;
