-- ok so se o processamento do ponto ficou por empresa: as duas assinaturas de
-- ponto_rep_processar_dias existem, nenhuma delas e executavel pelo navegador,
-- a versao (uuid, integer) tem filtro de tenant no corpo e o indice da fila por
-- empresa esta no lugar. QA-035.
WITH fns AS (
  SELECT p.oid, pg_get_function_identity_arguments(p.oid) AS args, p.prosrc
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'ponto_rep_processar_dias'
)
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM fns WHERE args = '_empresa_id uuid, _limite integer') THEN
    'FALHOU: ponto_rep_processar_dias(uuid, integer) ausente'
  WHEN NOT EXISTS (SELECT 1 FROM fns WHERE args = '_limite integer') THEN
    'FALHOU: ponto_rep_processar_dias(integer) ausente (compatibilidade)'
  WHEN EXISTS (SELECT 1 FROM fns WHERE has_function_privilege('anon', oid, 'EXECUTE')) THEN
    'FALHOU: anon executa a drenagem do ponto'
  WHEN EXISTS (SELECT 1 FROM fns WHERE has_function_privilege('authenticated', oid, 'EXECUTE')) THEN
    'FALHOU: authenticated executa a drenagem do ponto'
  WHEN NOT EXISTS (
    SELECT 1 FROM fns
     WHERE args = '_empresa_id uuid, _limite integer' AND prosrc ILIKE '%empresa_id = _empresa_id%'
  ) THEN 'FALHOU: drenagem por empresa sem filtro de tenant'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_indexes
     WHERE schemaname = 'public'
       AND indexname = 'idx_ponto_rep_dias_empresa_pendentes'
  ) THEN 'FALHOU: indice da fila por empresa ausente'
  ELSE 'ok'
END;