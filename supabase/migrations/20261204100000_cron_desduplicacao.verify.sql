-- Verificacao da etapa 188: o estado FINAL, nao o ledger de migration.
-- Cada uma das duas funcoes desduplicadas tem de ter exatamente UM job ativo,
-- e ele tem de ser o nome escolhido. O nome removido nao pode voltar.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml): o sidecar roda
-- com `psql -At`, SEM -q, e o gate reprova se QUALQUER linha nao vazia for
-- diferente de `ok` E tambem se a saida for VAZIA. Um bloco DO/PL-pgSQL imprime
-- o rotulo de comando `DO` no stdout, o que por si so reprova o deploy; por isso
-- este arquivo e so SELECT e comentario, sem bloco DO e sem meta-comando de psql.
--
-- Cada asercao do bloco original virou UM SELECT que devolve SEMPRE exatamente
-- uma linha e uma coluna: `ok` quando passa, a mensagem do autor original quando
-- falha. Nunca devolve NULL nem zero linhas (NULL e linha vazia seriam filtrados
-- pelo gate e a falha passaria calada). As 7 asercoes do bloco DO original estao
-- todas aqui, com o mesmo texto de falha; nenhuma foi afrouxada nem removida.
--
-- `cron.job` e referenciada diretamente, como no bloco original: se a extensao
-- pg_cron nao existir no banco de destino este sidecar aborta com erro de psql,
-- exatamente como o bloco DO abortava com undefined_table. A guarda de extensao
-- existe na migration (que decide se age), nao na verificacao (que afirma o
-- estado final); nao foi adicionada aqui para nao transformar "nao da para
-- verificar" em `ok` silencioso.

-- 1. purge_expired_idempotency_keys(): exatamente UM job ativo.
SELECT CASE
         WHEN count(*) = 1 THEN 'ok'
         ELSE format('VERIFY_188: purge_expired_idempotency_keys com %s jobs ativos (esperado 1)',
                     count(*))
       END
  FROM cron.job
 WHERE active AND command LIKE '%purge_expired_idempotency_keys%';

-- 2. ... e o nome que ficou e o escolhido. `(nenhum)` cobre o caso de zero jobs,
--    em que min(jobname) e NULL: sem o coalesce a linha sairia vazia e o gate a
--    descartaria, deixando a falha passar calada.
SELECT CASE
         WHEN min(jobname) = 'purge-idempotency-daily' THEN 'ok'
         ELSE 'VERIFY_188: ficou o nome ' || coalesce(min(jobname), '(nenhum)')
              || ' (esperado purge-idempotency-daily)'
       END
  FROM cron.job
 WHERE active AND command LIKE '%purge_expired_idempotency_keys%';

-- 3. cleanup_security_logs(): exatamente UM job ativo.
SELECT CASE
         WHEN count(*) = 1 THEN 'ok'
         ELSE format('VERIFY_188: cleanup_security_logs com %s jobs ativos (esperado 1)', count(*))
       END
  FROM cron.job
 WHERE active AND command LIKE '%cleanup_security_logs%';

-- 4. ... e o nome que ficou e o escolhido.
SELECT CASE
         WHEN min(jobname) = 'cleanup-security-logs-daily' THEN 'ok'
         ELSE 'VERIFY_188: ficou o nome ' || coalesce(min(jobname), '(nenhum)')
              || ' (esperado cleanup-security-logs-daily)'
       END
  FROM cron.job
 WHERE active AND command LIKE '%cleanup_security_logs%';

-- 5. Nenhum dos dois nomes desduplicados voltou a cron.job (ativo ou nao).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'VERIFY_188: job desduplicado ainda existe em cron.job'
       END
  FROM cron.job
 WHERE jobname IN ('purge_expired_idempotency_keys_daily', 'cleanup-rate-limits-daily');

-- 6. Os dois agendamentos comentados NAO devem existir (decisao do QA-187).
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'VERIFY_188: agendamento que o QA-187 vetou foi criado'
       END
  FROM cron.job
 WHERE jobname IN ('refresh-passivo-23h', 'training-image-dispatch');

-- 7. A limpeza real de rate limit nao e tocada por esta migration.
SELECT CASE
         WHEN EXISTS (
           SELECT 1 FROM cron.job WHERE jobname = 'purge-rate-limits-hourly' AND active
         ) THEN 'ok'
         ELSE 'VERIFY_188: purge-rate-limits-hourly sumiu (fora do escopo)'
       END;

-- VERIFY_188 ok: um job ativo por rotina desduplicada.
SELECT 'ok';
