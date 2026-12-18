-- O job diario de dashboards aponta para a funcao errada ha tanto tempo que os
-- indicadores de pessoal estao 63 dias atrasados.
--
-- DIAGNOSTICO (medido no canônico frjbfeamybqsejlvmqbl em 17/12/2026)
--
-- 1. O job `refresh-dashboard-mvs-daily` (`0 5 * * *`, ativo) executa
--    `SELECT public.refresh_dashboard_mvs()`. Essa funcao da
--    `REFRESH MATERIALIZED VIEW CONCURRENTLY` em `mv_status_change_daily` e
--    `mv_anomalies_hourly`, e **nenhuma das duas existe em schema nenhum**:
--      select count(*) from pg_class where relname = 'mv_status_change_daily'; -> 0
--      select count(*) from pg_class where relname = 'mv_anomalies_hourly';    -> 0
--    Cada REFRESH esta dentro de `EXCEPTION WHEN OTHERS`, que acumula o erro num
--    jsonb devolvido pela funcao -- e o job descarta o retorno. Todo dia as 05:00
--    o job "termina bem" com `refreshed: 0` e dois erros que ninguem le.
--
-- 2. A funcao que atualiza as matviews reais existe e **nao tem job nenhum**:
--    `public.refresh_dashboard_views()` da REFRESH em mv_headcount_daily,
--    mv_folha_summary, mv_turnover_rate, mv_ferias_balance e
--    mv_afastamento_summary.
--      select count(*) from cron.job where command like '%refresh_dashboard_views%'; -> 0
--
-- 3. Consequencia na tela: `get_indicadores_pessoal` le essas matviews e e
--    chamada por `src/hooks/useIndicadoresPessoal.ts:94` (tela de Indicadores de
--    Pessoal). Estado dos dados hoje:
--      max(snapshot_date) de mv_headcount_daily -> 2026-10-15  (current_date - 63)
--      max(mes) de mv_turnover_rate             -> 2026-11-01
--      max(mes) de mv_afastamento_summary       -> 2026-10-01
--    Ou seja: headcount, turnover e afastamentos congelados ha mais de dois
--    meses, sem nenhum aviso na tela.
--
-- O QUE ESTA MIGRATION FAZ
--   a) reaponta o job existente para `refresh_dashboard_views()`, mantendo nome e
--      horario (cron.schedule faz upsert pelo nome do job);
--   b) da a carga de recuperacao agora, com `REFRESH MATERIALIZED VIEW` **sem**
--      CONCURRENTLY -- a forma que roda sem ressalva dentro de transacao -- para
--      a tela nao ficar 63 dias atrasada ate as 05:00 de amanha.
--
-- O QUE ELA NAO FAZ
--   Nao dropa nem reescreve `refresh_dashboard_mvs()`: ela volta a ter sentido no
--   dia em que as duas matviews de anomalia existirem. So deixa de ser agendada.
--   Nao toca em `refresh-mv-folha` nem em `refresh-telemetry-mv`, que ja
--   funcionam (o REFRESH esta direto no comando do job, sem passar por funcao).
--
-- LOCK: o REFRESH nao concorrente pega ACCESS EXCLUSIVE na matview. Volume
-- medido: 11 linhas em mv_headcount_daily, 16 em mv_ferias_balance, 16
-- colaboradores no total -- janela desprezivel.
--
-- ROLLBACK (guarde para reverter):
--   SELECT cron.schedule('refresh-dashboard-mvs-daily', '0 5 * * *',
--                        'SELECT public.refresh_dashboard_mvs()');

DO $dashboards$
DECLARE
  v_mv text;
  v_job_antes text;
BEGIN
  IF to_regprocedure('public.refresh_dashboard_views()') IS NULL THEN
    RAISE EXCEPTION 'migration: public.refresh_dashboard_views() ausente; nada a reapontar';
  END IF;

  SELECT command INTO v_job_antes
  FROM cron.job WHERE jobname = 'refresh-dashboard-mvs-daily';

  IF v_job_antes IS NULL THEN
    RAISE EXCEPTION 'migration: job refresh-dashboard-mvs-daily nao existe; revisar antes de criar';
  END IF;

  RAISE NOTICE 'migration: job refresh-dashboard-mvs-daily executava %', v_job_antes;

  PERFORM cron.schedule(
    'refresh-dashboard-mvs-daily',
    '0 5 * * *',
    'SELECT public.refresh_dashboard_views()'
  );

  -- Carga de recuperacao: sem CONCURRENTLY de proposito (roda dentro de
  -- transacao sem ressalva). As cinco ja estao populadas e tem indice unico, o
  -- que mantem o CONCURRENTLY do job diario valido daqui para frente.
  FOREACH v_mv IN ARRAY ARRAY[
    'mv_headcount_daily',
    'mv_folha_summary',
    'mv_turnover_rate',
    'mv_ferias_balance',
    'mv_afastamento_summary'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = v_mv AND c.relkind = 'm'
    ) THEN
      RAISE EXCEPTION 'migration: matview public.% ausente', v_mv;
    END IF;

    EXECUTE format('REFRESH MATERIALIZED VIEW public.%I', v_mv);
    RAISE NOTICE 'migration: public.% atualizada', v_mv;
  END LOOP;
END;
$dashboards$;
