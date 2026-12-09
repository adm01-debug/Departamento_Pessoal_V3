-- QA-046: prova que o mascaramento de PII esta ativo em `auditoria_logs` e que
-- a lista de chaves nao perdeu as colunas de remuneracao e banco. SO LEITURA.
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

-- 1. O gatilho que a migration cria em `public.auditoria_logs` existe -- e a
--    trilha que de fato recebe `to_jsonb(OLD)`/`to_jsonb(NEW)` do colaborador.
SELECT CASE
         WHEN EXISTS (
           SELECT 1 FROM pg_trigger t
           JOIN pg_class c ON c.oid = t.tgrelid
           JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public'
             AND c.relname = 'auditoria_logs'
             AND t.tgname = 'trg_auditoria_logs_mask_sensitive'
             AND NOT t.tgisinternal
         ) THEN 'ok'
         ELSE 'QA-046: falta o gatilho trg_auditoria_logs_mask_sensitive em public.auditoria_logs'
       END;

-- 2. A lista de chaves da mascara cobre remuneracao (`salario_base`) e banco
--    (`agencia`). A variavel `corpo` do bloco original virou CTE; o `corpo IS
--    NULL` do original (funcao ausente) esta preservado pelo `count(*) > 0`, e a
--    comparacao com `count(*)` exige que TODA funcao homonima cubra as duas
--    chaves -- o `SELECT ... INTO` antigo olhava so a primeira.
WITH corpo AS (
  SELECT pg_get_functiondef(p.oid) AS def
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'mask_sensitive_audit_data'
)
SELECT CASE
         WHEN count(*) > 0
          AND count(*) FILTER (WHERE def LIKE '%salario_base%' AND def LIKE '%agencia%') = count(*)
           THEN 'ok'
         ELSE 'QA-046: mask_sensitive_audit_data nao cobre salario_base/agencia'
       END
FROM corpo;

-- 3. O gatilho da outra trilha continua no lugar.
SELECT CASE
         WHEN EXISTS (
           SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
           JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relname = 'audit_log'
             AND t.tgname = 'trg_audit_log_mask_sensitive'
         ) THEN 'ok'
         ELSE 'QA-046: o gatilho preexistente de audit_log sumiu'
       END;

SELECT 'ok';
