-- Sidecar de verificacao da 20261128120000 (somente leitura).
-- Prova, no catalogo pos-apply, que public.ferias ficou com UM CHECK de status,
-- que ele cobre o ciclo de vida usado pelo trigger de transicao, e que o
-- CHECK estreito (que recusava 'cancelada') nao voltou.
WITH estreito AS (
  SELECT 1 FROM pg_catalog.pg_constraint
   WHERE conrelid = 'public.ferias'::regclass AND conname = 'ferias_status_check'
),
largo AS (
  SELECT pg_get_constraintdef(oid) AS def, convalidated
    FROM pg_catalog.pg_constraint
   WHERE conrelid = 'public.ferias'::regclass AND conname = 'chk_ferias_status'
)
SELECT CASE
  WHEN to_regclass('public.ferias') IS NULL
    THEN 'FALHOU: public.ferias ausente'
  WHEN EXISTS (SELECT 1 FROM estreito)
    THEN 'FALHOU: ferias_status_check reapareceu (recusa cancelada)'
  WHEN NOT EXISTS (SELECT 1 FROM largo)
    THEN 'FALHOU: chk_ferias_status ausente'
  WHEN NOT EXISTS (
    SELECT 1 FROM largo
     WHERE def LIKE '%cancelada%' AND def LIKE '%pendente_aprovacao%'
       AND def LIKE '%em_analise%' AND def LIKE '%agendada%'
  ) THEN 'FALHOU: chk_ferias_status sem as grafias do ciclo de vida'
  WHEN EXISTS (SELECT 1 FROM largo WHERE def LIKE '%''aprovado''%')
    THEN 'FALHOU: chk_ferias_status ainda aceita a grafia aprovado'
  WHEN NOT EXISTS (SELECT 1 FROM largo WHERE convalidated)
    THEN 'FALHOU: chk_ferias_status ficou NOT VALID'
  ELSE 'ok'
END;