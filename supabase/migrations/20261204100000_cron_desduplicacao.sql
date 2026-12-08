-- Etapa 188 do QA: desduplicar os agendamentos medidos na etapa 187.
--
-- Medicao (Management API, 04/12/2026): 42 jobs, 42 ativos, zero falhas em 24h.
-- Sobraram DUAS funcoes com dois nomes ativos cada. Nenhum outro job e tocado:
-- desagendar nome fora da lista medida e ruido e pode falhar.
--
--   1) purge_expired_idempotency_keys(): mantem 'purge-idempotency-daily' (03:00)
--      e remove 'purge_expired_idempotency_keys_daily' (03:15).
--   2) cleanup_security_logs(): mantem 'cleanup-security-logs-daily' (03:30) e
--      remove 'cleanup-rate-limits-daily' (03:30) — nome enganoso, ele nao limpa
--      rate limit; a limpeza real de rate limit e 'purge-rate-limits-hourly',
--      que NAO e tocada aqui.
--
-- Rollback (guarde para reverter): os dois nomes removidos voltam com
--   SELECT cron.schedule('<nome>', '<schedule>', '<comando>')
-- com o schedule e o comando originais:
--   purge_expired_idempotency_keys_daily | 15 3 * * * | SELECT public.purge_expired_idempotency_keys();
--   cleanup-rate-limits-daily            | 30 3 * * * | SELECT public.cleanup_security_logs();

DO $desdup$
DECLARE
  _nome text;
  _existe integer;
BEGIN
  -- Guarda de extensao: a extensao pg_cron pode estar instalada fora do
  -- `public` (search_path do banco inclui `extensions` antes de `public`).
  -- Se nao estiver em lugar nenhum, o PL/pgSQL compila `cron.job` em runtime e
  -- aborta com undefined_table, derrubando o lote inteiro por um agendamento.
  IF NOT EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'
  ) OR to_regclass('cron.job') IS NULL THEN
    RAISE NOTICE 'cron: extensao pg_cron/job ausente neste banco -- desduplicacao ignorada';
    RETURN;
  END IF;

  FOREACH _nome IN ARRAY ARRAY[
    'purge_expired_idempotency_keys_daily',
    'cleanup-rate-limits-daily'
  ]
  LOOP
    -- Idempotente no replay: se o nome ja nao existe, nao faz nada.
    EXECUTE 'SELECT 1 FROM cron.job WHERE jobname = $1' INTO _existe USING _nome;
    IF _existe IS NOT NULL THEN
      PERFORM cron.unschedule(_nome);
      RAISE NOTICE 'cron: desagendado %', _nome;
    ELSE
      RAISE NOTICE 'cron: % ja ausente, nada a fazer', _nome;
    END IF;
  END LOOP;
END
$desdup$;
