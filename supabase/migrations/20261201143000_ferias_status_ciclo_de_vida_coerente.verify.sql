-- Sidecar de verificacao da 20261201143000 (somente leitura).
-- Prova, no catalogo pos-apply, que: (1) sobrou UM unico CHECK de status em
-- public.ferias; (2) ele esta validado; (3) ele cobre as 10 grafias do mapa de
-- transicoes e nao cobre as grafias fantasma (pendente/programada/aprovado/
-- cancelado); (4) o default da coluna status e 'solicitada'; (5)
-- programacao_ferias_converter grava 'solicitada' e nao grava mais 'pendente'.

WITH checks_status AS (
  SELECT conname, convalidated, pg_get_constraintdef(oid) AS def
    FROM pg_constraint
   WHERE conrelid = 'public.ferias'::regclass
     AND contype = 'c'
     AND pg_get_constraintdef(oid) ILIKE '%status%'
),
cobertura AS (
  SELECT
    bool_and((SELECT def FROM checks_status) LIKE '%''' || g || '''%') AS tem_todas
    FROM unnest(ARRAY[
      'solicitada','em_analise','pendente_aprovacao','aprovada','rejeitada',
      'cancelada','agendada','em_gozo','concluida','vencida'
    ]) AS g
),
fantasmas AS (
  SELECT
    bool_or((SELECT def FROM checks_status) LIKE '%''' || g || '''%') AS tem_alguma
    FROM unnest(ARRAY['pendente','programada','aprovado','cancelado','gozando','paga']) AS g
),
col_default AS (
  SELECT pg_get_expr(d.adbin, d.adrelid) AS expr
    FROM pg_attribute a
    LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
   WHERE a.attrelid = 'public.ferias'::regclass
     AND a.attname = 'status'
     AND a.attnum > 0
     AND NOT a.attisdropped
),
conversor AS (
  SELECT pg_get_functiondef(p.oid) AS def
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'programacao_ferias_converter'
)
SELECT CASE
  WHEN (SELECT count(*) FROM checks_status) <> 1
    THEN 'FALHOU: public.ferias tem ' || (SELECT count(*) FROM checks_status)::text || ' CHECK(s) de status; o esperado e exatamente 1'
  WHEN NOT (SELECT convalidated FROM checks_status)
    THEN 'FALHOU: o CHECK de status existe mas esta NOT VALID (ha linha legada fora do ciclo de vida)'
  WHEN NOT (SELECT tem_todas FROM cobertura)
    THEN 'FALHOU: o CHECK de status nao cobre as 10 grafias do mapa de transicoes'
  WHEN (SELECT tem_alguma FROM fantasmas)
    THEN 'FALHOU: o CHECK de status ainda aceita grafia fora do mapa de transicoes (pendente/programada/aprovado/cancelado/gozando/paga)'
  WHEN coalesce((SELECT expr FROM col_default), '') NOT LIKE '%''solicitada''%'
    THEN 'FALHOU: o default de public.ferias.status nao e ''solicitada'' (valor atual: ' || coalesce((SELECT expr FROM col_default), '<sem default>') || ')'
  WHEN (SELECT def FROM conversor) IS NULL
    THEN 'FALHOU: public.programacao_ferias_converter nao existe'
  WHEN (SELECT def FROM conversor) NOT LIKE '%''solicitada''%'
    THEN 'FALHOU: programacao_ferias_converter nao grava ''solicitada'''
  WHEN (SELECT def FROM conversor) LIKE '%0, ''pendente''%'
    THEN 'FALHOU: programacao_ferias_converter ainda grava ''pendente'' no INSERT de public.ferias'
  ELSE 'ok'
END;
