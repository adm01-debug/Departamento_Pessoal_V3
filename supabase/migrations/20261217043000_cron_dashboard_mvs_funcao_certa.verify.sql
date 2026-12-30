-- Sidecar da 20261217043000_cron_dashboard_mvs_funcao_certa.sql.
-- Contrato: cada SELECT devolve exatamente uma linha; qualquer linha diferente
-- de "ok" reprova o verify.

-- a1: o job existe, esta ativo e no mesmo horario.
select case when exists (
         select 1 from cron.job
         where jobname = 'refresh-dashboard-mvs-daily' and active and schedule = '0 5 * * *'
       ) then 'ok' else 'FALHOU a1: job refresh-dashboard-mvs-daily ausente, inativo ou com outro horario' end;

-- a2: o job passou a chamar a funcao certa.
select case when (select command from cron.job where jobname = 'refresh-dashboard-mvs-daily')
                 like '%refresh_dashboard_views%'
            then 'ok' else 'FALHOU a2: job ainda nao aponta para refresh_dashboard_views' end;

-- a3: e nao chama mais a funcao das matviews inexistentes.
select case when (select command from cron.job where jobname = 'refresh-dashboard-mvs-daily')
                 like '%refresh_dashboard_mvs%'
            then 'FALHOU a3: job ainda chama refresh_dashboard_mvs' else 'ok' end;

-- a4: nao nasceu job duplicado para a mesma funcao.
select case when (select count(*) from cron.job where command like '%refresh_dashboard_views%') = 1
            then 'ok' else 'FALHOU a4: numero inesperado de jobs chamando refresh_dashboard_views' end;

-- a5: a funcao antiga continua existindo (esta migration nao a dropa).
select case when to_regprocedure('public.refresh_dashboard_mvs()') is not null
            then 'ok' else 'FALHOU a5: refresh_dashboard_mvs foi removida; nao era para ser' end;

-- a6: as cinco matviews de dashboard seguem populadas.
select case when (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
                  where n.nspname='public' and c.relkind='m' and c.relispopulated
                    and c.relname in ('mv_headcount_daily','mv_folha_summary','mv_turnover_rate',
                                      'mv_ferias_balance','mv_afastamento_summary')) = 5
            then 'ok' else 'FALHOU a6: matview de dashboard nao populada' end;

-- a7: todas as cinco mantem indice unico (requisito do CONCURRENTLY do job).
select case when (select count(distinct c.relname) from pg_class c
                  join pg_namespace n on n.oid = c.relnamespace
                  join pg_index ix on ix.indrelid = c.oid and ix.indisunique
                  where n.nspname='public' and c.relkind='m'
                    and c.relname in ('mv_headcount_daily','mv_folha_summary','mv_turnover_rate',
                                      'mv_ferias_balance','mv_afastamento_summary')) = 5
            then 'ok' else 'FALHOU a7: matview de dashboard sem indice unico' end;

-- a8: a carga de recuperacao funcionou -- a matview foi recalculada a partir da
-- fonte. `snapshot_date` e o dia de `colaboradores.created_at` (nao a data do
-- refresh), entao "atrasada" se mede contra a fonte, nao contra current_date:
-- no canonico o colaborador mais novo foi criado em 2026-10-15 e o refresh
-- legitimo mantem essa data (por isso o run 50273309392 reprovou aqui).
select case when
              (select count(*) from public.mv_headcount_daily) =
              (select count(*) from (
                 select 1 from public.colaboradores
                  where created_at >= now() - interval '3 years'
                  group by empresa_id, date_trunc('day', created_at)::date, status, departamento
               ) fonte)
          and (select sum(headcount) from public.mv_headcount_daily) =
              (select count(*) from public.colaboradores
                where created_at >= now() - interval '3 years')
          and (select max(snapshot_date) from public.mv_headcount_daily) is not distinct from
              (select max(date_trunc('day', created_at)::date) from public.colaboradores
                where created_at >= now() - interval '3 years')
            then 'ok' else 'FALHOU a8: mv_headcount_daily nao reflete os colaboradores atuais' end;

-- a9: a RPC que a tela usa continua de pe.
select case when exists (
         select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname = 'get_indicadores_pessoal'
       ) then 'ok' else 'FALHOU a9: get_indicadores_pessoal ausente' end;
