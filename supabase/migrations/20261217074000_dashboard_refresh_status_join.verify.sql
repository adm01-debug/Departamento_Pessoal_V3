-- Sidecar de 20261217074000_dashboard_refresh_status_join.sql
-- Contrato: cada SELECT devolve exatamente uma linha; qualquer linha diferente
-- de 'ok' reprova o job "Verificar sidecars das migracoes".

-- a1: a view existe.
select case when to_regclass('public.v_dashboard_refresh_status') is not null
  then 'ok' else 'FALHOU a1: public.v_dashboard_refresh_status nao existe' end;

-- a2: uma linha por matview de dashboard -- este e o defeito que a migration conserta.
select case when (select count(*) from public.v_dashboard_refresh_status) = 5
  then 'ok'
  else 'FALHOU a2: a view devolve ' || (select count(*)::text from public.v_dashboard_refresh_status) || ' linha(s) em vez de 5' end;

-- a3: e sao exatamente as cinco esperadas.
select case when (
    select count(*) from public.v_dashboard_refresh_status
     where view_name in ('mv_headcount_daily', 'mv_folha_summary', 'mv_turnover_rate',
                         'mv_ferias_balance', 'mv_afastamento_summary')
  ) = 5 then 'ok' else 'FALHOU a3: a view nao cobre as cinco matviews de dashboard' end;

-- a4: sem nome repetido (o produto cartesiano repetia cada nome 480 vezes).
select case when not exists (
    select 1 from public.v_dashboard_refresh_status group by view_name having count(*) > 1
  ) then 'ok' else 'FALHOU a4: ha view_name repetido na view' end;

-- a5: a estatistica de cada linha e da PROPRIA matview, nao de uma tabela qualquer.
select case when not exists (
    select 1
      from public.v_dashboard_refresh_status v
      join pg_class c on c.relname = v.table_name
                     and c.relnamespace = 'public'::regnamespace
                     and c.relkind = 'm'
      join pg_stat_user_tables s on s.relid = c.oid
     where v.row_count is distinct from s.n_live_tup
  ) then 'ok' else 'FALHOU a5: row_count da view nao bate com n_live_tup da propria matview' end;

-- a6: contrato de colunas preservado (nome, ordem e tipo).
select case when (
    select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod), ',' order by a.attnum)
      from pg_attribute a
     where a.attrelid = 'public.v_dashboard_refresh_status'::regclass
       and a.attnum > 0 and not a.attisdropped
  ) = 'view_name:text,table_name:name,row_count:bigint,last_vacuum:timestamp with time zone,'
   || 'last_autovacuum:timestamp with time zone,last_analyze:timestamp with time zone,'
   || 'last_autoanalyze:timestamp with time zone,last_refresh_hint:timestamp with time zone'
  then 'ok' else 'FALHOU a6: as colunas da view mudaram de nome, ordem ou tipo' end;

-- a7: a definicao passou a usar o relid (o join que faltava).
select case when pg_get_viewdef('public.v_dashboard_refresh_status'::regclass, true) ~ 'relid'
  then 'ok' else 'FALHOU a7: a definicao da view nao liga pg_stat_user_tables pelo relid' end;

-- a8: nenhuma ampliacao de acesso -- a leitura segue restrita a dp_mcp_role.
select case when not exists (
    select 1 from pg_class c, aclexplode(c.relacl) g
     where c.oid = 'public.v_dashboard_refresh_status'::regclass
       and g.privilege_type = 'SELECT'
       and g.grantee::regrole::text in ('authenticated', 'anon')
  ) then 'ok' else 'FALHOU a8: a view ganhou SELECT para authenticated/anon -- fora do escopo' end;

-- a9: as cinco matviews continuam populadas (a view le estatistica, nao conteudo,
--     mas uma despopulada aqui significaria outro problema a investigar).
select case when (
    select count(*) from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'm' and c.relispopulated
       and c.relname in ('mv_headcount_daily', 'mv_folha_summary', 'mv_turnover_rate',
                         'mv_ferias_balance', 'mv_afastamento_summary')
  ) = 5 then 'ok' else 'FALHOU a9: alguma matview de dashboard esta despopulada' end;

-- a10: a RPC que serve a tela de indicadores segue de pe (ela le as mesmas matviews).
select case when to_regprocedure('public.get_indicadores_pessoal(uuid,integer,integer)') is not null
  then 'ok' else 'FALHOU a10: get_indicadores_pessoal(uuid,integer,integer) sumiu' end;
