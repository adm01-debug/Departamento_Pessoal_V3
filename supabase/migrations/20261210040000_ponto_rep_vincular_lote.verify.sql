-- ok se ponto_rep_vincular_lote(jsonb) existe, so service_role executa, e o
-- corpo preserva as duas guardas de seguranca (so grava se colaborador_id
-- for NULL e trata unique_violation sem abortar o lote). Etapa 243.
WITH fn AS (
  SELECT p.oid, p.prosrc
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'ponto_rep_vincular_lote'
     AND pg_get_function_identity_arguments(p.oid) = '_vinculos jsonb'
)
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM fn) THEN
    'FALHOU: ponto_rep_vincular_lote(jsonb) ausente'
  WHEN EXISTS (SELECT 1 FROM fn WHERE has_function_privilege('anon', oid, 'EXECUTE')) THEN
    'FALHOU: anon executa ponto_rep_vincular_lote'
  WHEN EXISTS (SELECT 1 FROM fn WHERE has_function_privilege('authenticated', oid, 'EXECUTE')) THEN
    'FALHOU: authenticated executa ponto_rep_vincular_lote'
  WHEN NOT EXISTS (SELECT 1 FROM fn WHERE has_function_privilege('service_role', oid, 'EXECUTE')) THEN
    'FALHOU: service_role sem EXECUTE em ponto_rep_vincular_lote'
  WHEN NOT EXISTS (SELECT 1 FROM fn WHERE prosrc ILIKE '%colaborador_id IS NULL%') THEN
    'FALHOU: funcao sem a guarda colaborador_id IS NULL'
  WHEN NOT EXISTS (SELECT 1 FROM fn WHERE prosrc ILIKE '%unique_violation%') THEN
    'FALHOU: funcao sem tratamento de unique_violation (ambiguidade)'
  ELSE 'ok'
END;
