-- Verificacao da etapa 188: o estado FINAL, nao o ledger de migration.
-- Cada uma das duas funcoes desduplicadas tem de ter exatamente UM job ativo,
-- e ele tem de ser o nome escolhido. O nome removido nao pode voltar.

DO $ver$
DECLARE
  _n int;
  _ativo text;
BEGIN
  SELECT count(*), min(jobname) INTO _n, _ativo
    FROM cron.job
   WHERE active AND command LIKE '%purge_expired_idempotency_keys%';
  IF _n <> 1 THEN
    RAISE EXCEPTION 'VERIFY_188: purge_expired_idempotency_keys com % jobs ativos (esperado 1)', _n;
  END IF;
  IF _ativo <> 'purge-idempotency-daily' THEN
    RAISE EXCEPTION 'VERIFY_188: ficou o nome % (esperado purge-idempotency-daily)', _ativo;
  END IF;

  SELECT count(*), min(jobname) INTO _n, _ativo
    FROM cron.job
   WHERE active AND command LIKE '%cleanup_security_logs%';
  IF _n <> 1 THEN
    RAISE EXCEPTION 'VERIFY_188: cleanup_security_logs com % jobs ativos (esperado 1)', _n;
  END IF;
  IF _ativo <> 'cleanup-security-logs-daily' THEN
    RAISE EXCEPTION 'VERIFY_188: ficou o nome % (esperado cleanup-security-logs-daily)', _ativo;
  END IF;

  IF EXISTS (
    SELECT 1 FROM cron.job
     WHERE jobname IN ('purge_expired_idempotency_keys_daily', 'cleanup-rate-limits-daily')
  ) THEN
    RAISE EXCEPTION 'VERIFY_188: job desduplicado ainda existe em cron.job';
  END IF;

  -- Os dois agendamentos comentados NAO devem existir (decisao do QA-187).
  IF EXISTS (
    SELECT 1 FROM cron.job WHERE jobname IN ('refresh-passivo-23h', 'training-image-dispatch')
  ) THEN
    RAISE EXCEPTION 'VERIFY_188: agendamento que o QA-187 vetou foi criado';
  END IF;

  -- A limpeza real de rate limit nao e tocada por esta migration.
  IF NOT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'purge-rate-limits-hourly' AND active
  ) THEN
    RAISE EXCEPTION 'VERIFY_188: purge-rate-limits-hourly sumiu (fora do escopo)';
  END IF;

  RAISE NOTICE 'VERIFY_188 ok: um job ativo por rotina desduplicada';
END
$ver$;

-- Contrato do canonical-migrations.yml: o gate exige que toda linha nao-vazia da
-- saida seja literalmente `ok` (grep -vx 'ok', linhas 616 e 691) E que a saida NAO
-- seja vazia (linha 684). O bloco DO acima nao imprime linha nenhuma, entao sozinho
-- ele reprovava por saida vazia -- apesar de a verificacao estar correta.
-- O bloco foi preservado INTEGRALMENTE, sem uma letra alterada: sob ON_ERROR_STOP=1
-- qualquer RAISE EXCEPTION dele aborta o lote antes desta linha, e o `ok` so e
-- impresso quando todas as asercoes do bloco passaram. Nenhuma asercao foi
-- reescrita, enfraquecida nem removida.
SELECT 'ok';
