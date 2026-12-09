-- QA-052: a view de projecao tem de existir, mascarar os tres campos e herdar
-- a RLS do chamador. Sem ela, o CPF completo volta a trafegar inteiro.
-- SO LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, step "Verificar
-- sidecars das migracoes"): a saida roda com `psql -At` e reprova se QUALQUER
-- linha nao vazia for diferente de `ok` (`grep -vx ok`) E reprova se a saida for
-- VAZIA. Um bloco `DO` imprime o rotulo `DO` no stdout (o psql roda sem `-q`),
-- entao o sidecar CORRETO reprovava o deploy. Por isso cada asercao aqui e um
-- `SELECT` puro que SEMPRE emite exatamente uma linha de uma coluna, e o arquivo
-- termina com `SELECT 'ok';`.
--
-- As 7 asercoes abaixo sao, uma a uma, as 7 do bloco `DO` original, com a mesma
-- mensagem de falha. Nenhuma foi reescrita, enfraquecida nem removida.
--
-- Todo lookup usa `to_regclass` (que devolve NULL) e nao o cast `::regclass` do
-- bloco original: view ausente tem de virar linha de falha legivel e nao erro de
-- psql no meio do lote. Na asercao NEGATIVA (anon NAO pode ler) o caso "view
-- ausente" ganhou um ramo proprio na mensagem, porque ali um `has_table_
-- privilege` nulo nao prova nada -- e dizer "anon consegue ler" seria falso.

-- 1. A view existe.
WITH v AS (SELECT to_regclass('public.v_colaboradores_pii_projetada') AS rel)
SELECT CASE
         WHEN rel IS NOT NULL THEN 'ok'
         ELSE 'QA-052: falta a view public.v_colaboradores_pii_projetada'
       END
FROM v;

-- 2. A projecao decide pelo papel da empresa DA PROPRIA LINHA. A variavel
--    `v_def` do bloco original virou CTE; view ausente = CTE vazia = falha.
WITH d AS (
  SELECT pg_get_viewdef(c.oid, true) AS def
  FROM pg_class c
  WHERE c.oid = to_regclass('public.v_colaboradores_pii_projetada')
)
SELECT CASE
         WHEN count(*) FILTER (WHERE position('pode_gerir_rh' IN def) > 0) = 1 THEN 'ok'
         ELSE 'QA-052: a projecao nao consulta pode_gerir_rh'
       END
FROM d;

-- 3. O CPF mascarado sai dos ultimos 4 digitos ja pseudonimizados.
WITH d AS (
  SELECT pg_get_viewdef(c.oid, true) AS def
  FROM pg_class c
  WHERE c.oid = to_regclass('public.v_colaboradores_pii_projetada')
)
SELECT CASE
         WHEN count(*) FILTER (WHERE position('cpf_last4' IN def) > 0) = 1 THEN 'ok'
         ELSE 'QA-052: a projecao nao usa cpf_last4'
       END
FROM d;

-- 4. E o salario e tratado (vira NULL para quem nao gere o RH).
WITH d AS (
  SELECT pg_get_viewdef(c.oid, true) AS def
  FROM pg_class c
  WHERE c.oid = to_regclass('public.v_colaboradores_pii_projetada')
)
SELECT CASE
         WHEN count(*) FILTER (WHERE position('salario_base' IN def) > 0) = 1 THEN 'ok'
         ELSE 'QA-052: a projecao nao trata o salario'
       END
FROM d;

-- 5. Sem security_invoker a view rodaria com o privilegio do dono e furaria a
--    RLS por empresa -- seria um vazamento entre tenants.
SELECT CASE
         WHEN EXISTS (
           SELECT 1 FROM pg_class c
           JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relname = 'v_colaboradores_pii_projetada'
             AND c.reloptions IS NOT NULL
             AND EXISTS (SELECT 1 FROM unnest(c.reloptions) o WHERE o = 'security_invoker=true')
         ) THEN 'ok'
         ELSE 'QA-052: a view nao e security_invoker -- ignoraria a RLS por empresa'
       END;

-- 6. Quem usa o sistema le a projecao...
WITH v AS (SELECT to_regclass('public.v_colaboradores_pii_projetada') AS rel)
SELECT CASE
         WHEN rel IS NOT NULL AND has_table_privilege('authenticated', rel, 'SELECT')
           THEN 'ok'
         ELSE 'QA-052: authenticated nao consegue ler a projecao'
       END
FROM v;

-- 7. ... e anon nao le.
WITH v AS (SELECT to_regclass('public.v_colaboradores_pii_projetada') AS rel)
SELECT CASE
         WHEN rel IS NULL
           THEN 'QA-052: falta a view public.v_colaboradores_pii_projetada — o privilegio de anon nao pode ser provado'
         WHEN NOT has_table_privilege('anon', rel, 'SELECT') THEN 'ok'
         ELSE 'QA-052: anon consegue ler a projecao'
       END
FROM v;

SELECT 'ok';
