-- Conserta a cadeia do passivo trabalhista: conta duplicado e nunca pode ser
-- atualizada.
--
-- AUTORIZACAO: o dono autorizou expressamente mexer em "Views e materialized
-- views, incluindo suas dependencias", que e o que esta migration faz
-- (DROP + CREATE de mv_passivo_trabalhista levando junto v_passivo_summary,
-- recriada identica logo em seguida).
--
-- DIAGNOSTICO (medido no canonico frjbfeamybqsejlvmqbl em 17/12/2026)
--
-- 1. DUPLICIDADE. `mv_passivo_trabalhista` faz
--      LEFT JOIN mv_saldo_ferias sf ON (sf.colaborador_id = fgts.colaborador_id)
--    e `mv_saldo_ferias` e unica por **ferias_id**, ou seja, uma linha por
--    periodo aquisitivo. Entao um colaborador com N periodos vira N linhas na
--    consolidacao, cada uma com o FGTS, o 13o, a multa e o INSS patronal
--    inteiros. Medido na base real: 16 colaboradores, 1 deles com 3 periodos de
--    ferias -> a consolidacao emitiria **18 linhas em vez de 16**, e
--    `v_passivo_summary.total_passivo_empresa`, que e um SUM, sairia inflado.
--
-- 2. NUNCA POPULADA. As quatro matviews da cadeia estao com
--    `relispopulated = false`:
--      mv_saldo_ferias, mv_provisao_13, mv_fgts_passivo, mv_passivo_trabalhista
--    Matview nao populada nao devolve zero linhas, devolve **erro**: medido ao
--    vivo, `select count(*) from public.mv_fgts_passivo` ->
--    `55000 ... has not been populated`.
--
-- 3. REFRESH IMPOSSIVEL. `refresh_passivo_trabalhista()` usa **so**
--    `REFRESH ... CONCURRENTLY`, que o Postgres recusa em matview nao populada,
--    logo nunca deu a primeira carga. E `mv_passivo_trabalhista` **nao tem
--    indice unico** (so idx_mv_passivo_empresa e idx_mv_passivo_colab, ambos
--    nao-unicos), entao o CONCURRENTLY falharia nela mesmo depois de populada.
--
-- 4. SEM AGENDAMENTO. `select count(*) from cron.job where command like
--    '%refresh_passivo_trabalhista%'` -> **0**.
--
-- O QUE ESTA MIGRATION FAZ
--   a) da a primeira carga nas tres matviews-folha (REFRESH sem CONCURRENTLY,
--      a forma que roda dentro de transacao);
--   b) recria `mv_passivo_trabalhista` agregando mv_saldo_ferias por
--      colaborador antes do join -- SUM em `valor_provisao_ferias` (o passivo e
--      a soma do saldo dos periodos em aberto) e MAX em
--      `provisao_mensal_ferias` (salario_base/12 * 4/3: o mesmo valor repetido
--      em todas as linhas do colaborador, somar triplicaria uma taxa mensal);
--   c) cria o indice UNICO que faltava, agora possivel porque a consolidacao
--      passa a ter uma linha por colaborador, e recria os dois indices antigos;
--   d) recria `v_passivo_summary` identica e devolve os GRANTs exatos que os
--      dois objetos tinham (SELECT para dp_mcp_role, ALL para service_role;
--      nada para anon/authenticated, como hoje);
--   e) agenda `refresh_passivo_trabalhista()` no pg_cron, que passa a funcionar
--      porque as quatro ficam populadas e com indice unico.
--
-- O QUE ELA NAO FAZ
--   Nao toca em `refresh_passivo_trabalhista()`. A PR aberta #1648, de outro
--   agente, da CREATE OR REPLACE nessa funcao
--   (20261215160000_refresh_passivo_revoke_api.sql); como esta migration mexe na
--   matview, no indice, nos dados e no cron, e nao no corpo da funcao, as duas
--   se compoem em qualquer ordem.
--
-- ROLLBACK: a definicao anterior de mv_passivo_trabalhista esta no baseline
--   canonico; para voltar, recrie-a com o LEFT JOIN direto em mv_saldo_ferias e
--   remova o indice unico e o job:
--     SELECT cron.unschedule('refresh-passivo-trabalhista-daily');

DO $passivo$
DECLARE
  v_mv text;
BEGIN
  FOREACH v_mv IN ARRAY ARRAY['mv_saldo_ferias','mv_provisao_13','mv_fgts_passivo','mv_passivo_trabalhista'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = v_mv AND c.relkind = 'm'
    ) THEN
      RAISE EXCEPTION 'migration: matview public.% ausente', v_mv;
    END IF;
  END LOOP;

  -- As folhas precisam estar populadas antes de a consolidacao ser criada WITH DATA.
  FOREACH v_mv IN ARRAY ARRAY['mv_saldo_ferias','mv_provisao_13','mv_fgts_passivo'] LOOP
    IF EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = v_mv AND c.relkind = 'm' AND c.relispopulated = false
    ) THEN
      EXECUTE format('REFRESH MATERIALIZED VIEW public.%I', v_mv);
      RAISE NOTICE 'migration: public.% populada pela primeira vez', v_mv;
    END IF;
  END LOOP;
END;
$passivo$;

-- CASCADE derruba public.v_passivo_summary, recriada identica mais abaixo.
DROP MATERIALIZED VIEW IF EXISTS public.mv_passivo_trabalhista CASCADE;

CREATE MATERIALIZED VIEW public.mv_passivo_trabalhista AS
 SELECT fgts.empresa_id,
    fgts.colaborador_id,
    fgts.colaborador_nome,
    COALESCE(sf.valor_provisao_ferias, (0)::numeric) AS provisao_ferias,
    COALESCE(sf.provisao_mensal_ferias, (0)::numeric) AS provisao_mensal_ferias,
    COALESCE(t13.valor_acumulado_13, (0)::numeric) AS provisao_13,
    COALESCE(t13.provisao_mensal_13, (0)::numeric) AS provisao_mensal_13,
    COALESCE(fgts.provisao_mensal_fgts, (0)::numeric) AS provisao_mensal_fgts,
        CASE
            WHEN fgts.is_desligado THEN COALESCE(fgts.provisao_multa_estimada, (0)::numeric)
            ELSE (0)::numeric
        END AS provisao_multa_fgts,
    COALESCE(fgts.provisao_inss_patronal_mensal, (0)::numeric) AS provisao_inss_patronal,
    (((((COALESCE(sf.valor_provisao_ferias, (0)::numeric) + COALESCE(t13.valor_acumulado_13, (0)::numeric)) + COALESCE(fgts.provisao_mensal_fgts, (0)::numeric)) +
        CASE
            WHEN fgts.is_desligado THEN COALESCE(fgts.provisao_multa_estimada, (0)::numeric)
            ELSE (0)::numeric
        END) + COALESCE(fgts.provisao_inss_patronal_mensal, (0)::numeric)))::numeric(15,2) AS total_passivo,
    ((((COALESCE(sf.provisao_mensal_ferias, (0)::numeric) + COALESCE(t13.provisao_mensal_13, (0)::numeric)) + COALESCE(fgts.provisao_mensal_fgts, (0)::numeric)) + COALESCE(fgts.provisao_inss_patronal_mensal, (0)::numeric)))::numeric(15,2) AS total_provisao_mensal,
    fgts.data_admissao,
    fgts.salario_base,
    fgts.data_desligamento,
    fgts.is_desligado,
    fgts.computed_at,
    now() AS updated_at
   FROM ((public.mv_fgts_passivo fgts
     LEFT JOIN (
        -- Agregacao por colaborador: sem ela o join multiplica a linha do
        -- colaborador pelo numero de periodos aquisitivos e o FGTS, o 13o, a
        -- multa e o INSS patronal entram varias vezes no total_passivo.
        SELECT s.colaborador_id,
               SUM(s.valor_provisao_ferias) AS valor_provisao_ferias,
               MAX(s.provisao_mensal_ferias) AS provisao_mensal_ferias
          FROM public.mv_saldo_ferias s
         GROUP BY s.colaborador_id
     ) sf ON ((sf.colaborador_id = fgts.colaborador_id)))
     LEFT JOIN public.mv_provisao_13 t13 ON ((t13.colaborador_id = fgts.colaborador_id)))
 WITH DATA;

-- O indice unico que faltava: so possivel depois da agregacao acima, e e o que
-- o REFRESH ... CONCURRENTLY exige.
CREATE UNIQUE INDEX idx_mv_passivo_pk ON public.mv_passivo_trabalhista USING btree (colaborador_id);
CREATE INDEX idx_mv_passivo_empresa ON public.mv_passivo_trabalhista USING btree (empresa_id, total_passivo DESC);
CREATE INDEX idx_mv_passivo_colab ON public.mv_passivo_trabalhista USING btree (colaborador_id);

GRANT SELECT ON public.mv_passivo_trabalhista TO dp_mcp_role;
GRANT ALL ON public.mv_passivo_trabalhista TO service_role;

COMMENT ON MATERIALIZED VIEW public.mv_passivo_trabalhista IS
  'Passivo trabalhista por colaborador. Uma linha por colaborador: mv_saldo_ferias e agregada por colaborador antes do join (SUM do saldo dos periodos, MAX da provisao mensal), senao o FGTS/13o/INSS entram uma vez por periodo aquisitivo.';

CREATE VIEW public.v_passivo_summary AS
 SELECT empresa_id,
    count(*) AS total_colaboradores,
    (sum(total_passivo))::numeric(15,2) AS total_passivo_empresa,
    (sum(provisao_ferias))::numeric(15,2) AS total_ferias,
    (sum(provisao_13))::numeric(15,2) AS total_13,
    (sum(provisao_mensal_fgts))::numeric(15,2) AS total_fgts_mensal,
    (sum(provisao_multa_fgts))::numeric(15,2) AS total_multa_fgts,
    (sum(provisao_inss_patronal))::numeric(15,2) AS total_inss_patronal,
    (sum(total_provisao_mensal))::numeric(15,2) AS total_provisao_mensal,
    (avg((total_passivo / NULLIF(salario_base, (0)::numeric))))::numeric(5,2) AS meses_salarios_passivo,
    max(updated_at) AS ultimo_calculo,
    count(
        CASE
            WHEN is_desligado THEN 1
            ELSE NULL::integer
        END) AS desligados_com_passivo
   FROM public.mv_passivo_trabalhista
  GROUP BY empresa_id;

GRANT SELECT ON public.v_passivo_summary TO dp_mcp_role;
GRANT ALL ON public.v_passivo_summary TO service_role;

-- Agendamento que nunca existiu. Roda depois do refresh de dashboards (05:00) e
-- antes do expediente.
SELECT cron.schedule(
  'refresh-passivo-trabalhista-daily',
  '40 5 * * *',
  'SELECT public.refresh_passivo_trabalhista()'
);
