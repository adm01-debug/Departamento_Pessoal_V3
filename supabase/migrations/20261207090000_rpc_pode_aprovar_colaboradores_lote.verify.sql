-- Sidecar de 20261207090000_rpc_pode_aprovar_colaboradores_lote.sql (etapa 248, HK-06).
-- SELECT puro: devolve 'ok' ou a primeira falha (qualquer valor diferente de 'ok'
-- reprova o sidecar no CI). Mesmas asserções do sidecar original em DO $$.
WITH f AS (
  SELECT p.oid,
         pg_get_functiondef(p.oid) AS def,
         pg_get_function_result(p.oid) AS resultado,
         p.prosecdef
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'pode_aprovar_colaboradores'
)
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM f)
    THEN 'FALHOU: funcao pode_aprovar_colaboradores ausente'
  -- A regra tem de continuar delegada a funcao individual.
  WHEN EXISTS (SELECT 1 FROM f WHERE position('pode_aprovar_colaborador(' in def) = 0)
    THEN 'FALHOU: lote deixou de delegar a pode_aprovar_colaborador'
  WHEN EXISTS (SELECT 1 FROM f WHERE position('SET search_path' in def) = 0)
    THEN 'FALHOU: search_path fixo ausente (SECURITY DEFINER)'
  WHEN EXISTS (SELECT 1 FROM f WHERE NOT prosecdef)
    THEN 'FALHOU: funcao em lote nao e SECURITY DEFINER'
  -- Contrato com o front (avaliacaoService.listarAprovacoesEmLote).
  WHEN EXISTS (
    SELECT 1 FROM f
     WHERE resultado IS NULL
        OR position('colaborador_id' in resultado) = 0
        OR position('permitido' in resultado) = 0
  ) THEN 'FALHOU: contrato de saida (colaborador_id, permitido) mudou'
  -- A funcao individual continua existindo (outras telas dependem dela).
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'pode_aprovar_colaborador'
  ) THEN 'FALHOU: pode_aprovar_colaborador individual sumiu'
  -- Lote vazio nao pode devolver linha fantasma.
  WHEN EXISTS (SELECT 1 FROM public.pode_aprovar_colaboradores(ARRAY[]::uuid[]))
    THEN 'FALHOU: array vazio devolveu linhas'
  -- anon nao executa.
  WHEN has_function_privilege('anon', 'public.pode_aprovar_colaboradores(uuid[])', 'EXECUTE')
    THEN 'FALHOU: anon executa pode_aprovar_colaboradores'
  ELSE 'ok'
END AS veredito;
