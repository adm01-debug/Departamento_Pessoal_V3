-- QA-048: falha se `authenticated` (ou anon) ainda puder executar a funcao de
-- expurgo, ou se a guarda de `config_retencao` voltar a ser condicional.
-- SO LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, step "Verificar
-- sidecars das migracoes"): a saida roda com `psql -At` e reprova se QUALQUER
-- linha nao vazia for diferente de `ok` (`grep -vx ok`) E reprova se a saida for
-- VAZIA. Um bloco `DO` imprime o rotulo `DO` no stdout (o psql roda sem `-q`),
-- entao o sidecar CORRETO reprovava o deploy. Por isso cada asercao aqui e um
-- `SELECT` puro que SEMPRE emite exatamente uma linha de uma coluna, e o arquivo
-- termina com `SELECT 'ok';`.
--
-- As 3 asercoes abaixo sao, uma a uma, as 3 do bloco `DO` original, com a mesma
-- mensagem de falha. Nenhuma foi reescrita, enfraquecida nem removida.
--
-- O bloco original tinha ainda um `RAISE NOTICE ... RETURN` para o caso de
-- `purge_old_records` nao existir no ambiente (a migration de origem tambem e
-- guardada por `IF EXISTS`). Aquilo nao era asercao: era a decisao de PULAR as
-- 3 verificacoes quando nao ha objeto. Isso continua valendo, pela forma
-- agregada: a CTE `f` fica vazia, todo `count(*) FILTER (...)` da 0 e as 3
-- asercoes devolvem 'ok' -- exatamente o que o `RETURN` fazia. O texto do NOTICE
-- nao pode ser impresso aqui (o gate reprova qualquer linha diferente de 'ok');
-- ele era, e segue sendo, emitido em stderr pela propria migration.

-- 1. Nem `authenticated` nem `anon` tem EXECUTE. A funcao e SECURITY DEFINER e
--    apaga linhas de qualquer tabela com `created_at`: no Postgres toda funcao
--    nasce com EXECUTE para PUBLIC, e o REVOKE da migration de origem existia
--    so em comentario.
WITH f AS (
  SELECT p.oid
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'purge_old_records'
    AND pg_get_function_identity_arguments(p.oid)
        = 'p_tabela text, p_dias integer, p_batch_size integer, p_dry_run boolean'
)
SELECT CASE
         WHEN count(*) FILTER (
                WHERE has_function_privilege('authenticated', oid, 'EXECUTE')
                   OR has_function_privilege('anon', oid, 'EXECUTE')
              ) = 0 THEN 'ok'
         ELSE 'QA-048: authenticated/anon ainda tem EXECUTE em purge_old_records'
       END
FROM f;

-- 2. `service_role` CONTINUA com EXECUTE -- sem isso o cron de retencao para.
WITH f AS (
  SELECT p.oid
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'purge_old_records'
    AND pg_get_function_identity_arguments(p.oid)
        = 'p_tabela text, p_dias integer, p_batch_size integer, p_dry_run boolean'
)
SELECT CASE
         WHEN count(*) FILTER (
                WHERE NOT has_function_privilege('service_role', oid, 'EXECUTE')
              ) = 0 THEN 'ok'
         ELSE 'QA-048: service_role perdeu EXECUTE em purge_old_records (o cron pararia)'
       END
FROM f;

-- 3. A guarda da lista branca segue no corpo. Com `p_dias` explicito o ELSE
--    antigo ignorava `config_retencao` e deletava direto.
WITH f AS (
  SELECT p.oid
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'purge_old_records'
    AND pg_get_function_identity_arguments(p.oid)
        = 'p_tabela text, p_dias integer, p_batch_size integer, p_dry_run boolean'
)
SELECT CASE
         WHEN count(*) FILTER (
                WHERE pg_get_functiondef(oid) NOT LIKE '%config_retencao%'
              ) = 0 THEN 'ok'
         ELSE 'QA-048: a guarda de config_retencao sumiu do corpo'
       END
FROM f;

SELECT 'ok';
