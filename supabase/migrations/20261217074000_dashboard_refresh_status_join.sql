-- 20261217074000_dashboard_refresh_status_join.sql
--
-- Causa: public.v_dashboard_refresh_status devolve 2400 linhas em vez de 5.
-- Cada ramo do UNION ALL faz
--
--     FROM pg_stat_user_tables JOIN pg_class ON pg_class.relname = 'mv_...'
--
-- sem NENHUMA condicao ligando as duas tabelas: o filtro so prende o lado do
-- pg_class, e o lado do pg_stat_user_tables entra inteiro. Resultado medido no
-- canonico: 480 tabelas x 5 ramos = 2400 linhas, e em cada uma o row_count e os
-- carimbos de vacuum/analyze sao de uma tabela QUALQUER do banco, rotulada com
-- o nome da matview. A view nao esta so inutil: ela responde errado.
--
-- Quem olharia isso: a propria PR #1695 (conserto do cron do dashboard) aponta
-- esta view como o instrumento para conferir o refresh depois do apply. Um
-- instrumento que mente e pior do que nenhum.
--
-- Correcao: trocar o join inventado pelo correto -- pg_class.oid =
-- pg_stat_user_tables.relid -- e listar as cinco matviews reais de uma vez, em
-- vez de repetir o mesmo SELECT cinco vezes. Mesmas 8 colunas, mesmos nomes,
-- mesmos tipos, mesma ordem: CREATE OR REPLACE VIEW exige isso e nenhum
-- consumidor precisa mudar (medido: nenhuma view, funcao ou arquivo de src
-- referencia esta view hoje).
--
-- Escopo: so o join. Nao muda o significado de last_refresh_hint (que segue
-- sendo um palpite por vacuum/analyze, como o proprio nome diz), nao adiciona
-- coluna, nao mexe em GRANT (segue so dp_mcp_role) e nao toca nas matviews.
--
-- Rollback: a definicao anterior esta no baseline canonico
-- (supabase/baseline/20260831_canonical/canonical_schema.sql); reaplicar aquele
-- CREATE VIEW restaura o comportamento antigo -- que e o defeito.


DO $guarda$
DECLARE
  v_linhas    bigint;
  v_matviews  integer;
BEGIN
  IF to_regclass('public.v_dashboard_refresh_status') IS NULL THEN
    RAISE EXCEPTION 'public.v_dashboard_refresh_status nao existe -- migration fora de contexto';
  END IF;

  SELECT count(*) INTO v_matviews
    FROM pg_class c
   WHERE c.relnamespace = 'public'::regnamespace
     AND c.relkind = 'm'
     AND c.relname IN ('mv_headcount_daily', 'mv_folha_summary', 'mv_turnover_rate',
                       'mv_ferias_balance', 'mv_afastamento_summary');

  IF v_matviews <> 5 THEN
    RAISE EXCEPTION 'esperava as 5 matviews de dashboard em public, encontrei % -- o estado do banco nao e o que esta migration diagnosticou', v_matviews;
  END IF;

  EXECUTE 'SELECT count(*) FROM public.v_dashboard_refresh_status' INTO v_linhas;
  IF v_linhas = 5 THEN
    RAISE NOTICE 'a view ja devolve 5 linhas; a redefinicao abaixo e idempotente';
  ELSE
    RAISE NOTICE 'view devolvendo % linha(s) -- corrigindo o join', v_linhas;
  END IF;
END
$guarda$;

CREATE OR REPLACE VIEW public.v_dashboard_refresh_status AS
  SELECT c.relname::text COLLATE "default" AS view_name,
         c.relname AS table_name,
         s.n_live_tup AS row_count,
         s.last_vacuum,
         s.last_autovacuum,
         s.last_analyze,
         s.last_autoanalyze,
         GREATEST(
           COALESCE(s.last_autovacuum, s.last_vacuum),
           COALESCE(s.last_autoanalyze, s.last_analyze)
         ) AS last_refresh_hint
    FROM pg_class c
    -- O join que faltava: relid do pg_stat_user_tables e o oid da propria
    -- relacao. Sem ele, o lado das estatisticas entrava inteiro.
    LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
   WHERE c.relnamespace = 'public'::regnamespace
     AND c.relkind = 'm'
     AND c.relname IN ('mv_headcount_daily', 'mv_folha_summary', 'mv_turnover_rate',
                       'mv_ferias_balance', 'mv_afastamento_summary');

