-- Sidecar da 20261217045000_passivo_trabalhista_sem_fanout.sql.
-- Contrato: cada SELECT devolve exatamente uma linha; qualquer linha diferente
-- de "ok" reprova o verify.

-- a1: as quatro matviews da cadeia existem.
select case when (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
                  where n.nspname='public' and c.relkind='m'
                    and c.relname in ('mv_saldo_ferias','mv_provisao_13','mv_fgts_passivo','mv_passivo_trabalhista')) = 4
            then 'ok' else 'FALHOU a1: falta matview da cadeia do passivo' end;

-- a2: nenhuma delas segue sem populacao (era o defeito 2).
select case when (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
                  where n.nspname='public' and c.relkind='m' and c.relispopulated = false
                    and c.relname in ('mv_saldo_ferias','mv_provisao_13','mv_fgts_passivo','mv_passivo_trabalhista')) = 0
            then 'ok' else 'FALHOU a2: matview do passivo ainda nao populada' end;

-- a3: o indice unico existe (era o defeito 3; requisito do CONCURRENTLY).
select case when exists (
         select 1 from pg_index ix
         join pg_class c on c.oid = ix.indrelid
         join pg_namespace n on n.oid = c.relnamespace
         where n.nspname='public' and c.relname='mv_passivo_trabalhista' and ix.indisunique
       ) then 'ok' else 'FALHOU a3: mv_passivo_trabalhista sem indice unico' end;

-- a4: uma linha por colaborador, sem fan-out (era o defeito 1).
select case when (select count(*) from public.mv_passivo_trabalhista)
               = (select count(distinct colaborador_id) from public.mv_passivo_trabalhista)
            then 'ok' else 'FALHOU a4: mv_passivo_trabalhista tem mais de uma linha por colaborador' end;

-- a5: a agregacao por colaborador esta na definicao.
select case when (select definition from pg_matviews
                  where schemaname='public' and matviewname='mv_passivo_trabalhista')
                 like '%GROUP BY%' then 'ok'
            else 'FALHOU a5: a definicao voltou a fazer join direto em mv_saldo_ferias' end;

-- a6: a view dependente foi recriada e responde.
select case when (select count(*) from public.v_passivo_summary) >= 0
            then 'ok' else 'FALHOU a6' end;

-- a7: os totais da empresa batem com a soma por colaborador (prova de que o
-- SUM da view nao conta ninguem duas vezes).
select case when coalesce((select sum(total_passivo_empresa) from public.v_passivo_summary), 0)
               = coalesce((select round(sum(total_passivo), 2) from public.mv_passivo_trabalhista), 0)
            then 'ok' else 'FALHOU a7: total por empresa diverge da soma por colaborador' end;

-- a8: total_colaboradores da view nao conta linha repetida.
select case when coalesce((select sum(total_colaboradores) from public.v_passivo_summary), 0)
               = coalesce((select count(distinct colaborador_id) from public.mv_passivo_trabalhista), 0)
            then 'ok' else 'FALHOU a8: total_colaboradores conta linha duplicada' end;

-- a9: os GRANTs voltaram como estavam (nada para anon/authenticated).
select case when has_table_privilege('dp_mcp_role', 'public.mv_passivo_trabalhista', 'SELECT')
             and has_table_privilege('service_role', 'public.mv_passivo_trabalhista', 'SELECT')
             and not has_table_privilege('anon', 'public.mv_passivo_trabalhista', 'SELECT')
             and not has_table_privilege('authenticated', 'public.mv_passivo_trabalhista', 'SELECT')
            then 'ok' else 'FALHOU a9: GRANTs de mv_passivo_trabalhista nao conferem' end;

-- a10: idem para a view dependente.
select case when has_table_privilege('dp_mcp_role', 'public.v_passivo_summary', 'SELECT')
             and has_table_privilege('service_role', 'public.v_passivo_summary', 'SELECT')
             and not has_table_privilege('anon', 'public.v_passivo_summary', 'SELECT')
             and not has_table_privilege('authenticated', 'public.v_passivo_summary', 'SELECT')
            then 'ok' else 'FALHOU a10: GRANTs de v_passivo_summary nao conferem' end;

-- a11: o refresh diario passou a existir (era o defeito 4).
select case when exists (
         select 1 from cron.job
         where jobname = 'refresh-passivo-trabalhista-daily' and active
           and command like '%refresh_passivo_trabalhista%'
       ) then 'ok' else 'FALHOU a11: job refresh-passivo-trabalhista-daily ausente ou inativo' end;

-- a12: a funcao de refresh continua existindo (esta migration nao a toca).
select case when to_regprocedure('public.refresh_passivo_trabalhista()') is not null
            then 'ok' else 'FALHOU a12: refresh_passivo_trabalhista sumiu' end;
