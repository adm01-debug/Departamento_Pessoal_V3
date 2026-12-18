-- Contrato do gate de sidecars (canonical-migrations.yml, passo "Verificar
-- sidecars das migracoes"): a saida roda com `psql -At` e reprova qualquer
-- linha nao vazia diferente de `ok`. Cada SELECT devolve exatamente uma linha.
--
-- Estado esperado depois de 20261217025000: a funcao continua existindo (nao
-- foi dropada), nenhum dos tres papeis de API tem EXECUTE, e os papeis de
-- servico mantiveram o deles.

SELECT CASE
  WHEN to_regprocedure('public.run_rls_tests()') IS NULL
    THEN 'FALHOU: funcao run_rls_tests() ausente -- esta migration revoga grant, nao dropa objeto'
  ELSE 'ok' END;

SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM unnest(ARRAY['public', 'anon', 'authenticated']) AS papel(nome)
    WHERE has_function_privilege(papel.nome, to_regprocedure('public.run_rls_tests()'), 'EXECUTE')
  )
    THEN 'FALHOU: run_rls_tests() ainda executavel por PUBLIC/anon/authenticated'
  ELSE 'ok' END
WHERE to_regprocedure('public.run_rls_tests()') IS NOT NULL;

SELECT CASE
  WHEN has_function_privilege('service_role', to_regprocedure('public.run_rls_tests()'), 'EXECUTE') IS NOT TRUE
    THEN 'FALHOU: service_role perdeu EXECUTE (regressao de grant)'
  ELSE 'ok' END
WHERE to_regprocedure('public.run_rls_tests()') IS NOT NULL;

SELECT CASE
  WHEN has_function_privilege('postgres', to_regprocedure('public.run_rls_tests()'), 'EXECUTE') IS NOT TRUE
    THEN 'FALHOU: postgres perdeu EXECUTE (regressao de grant)'
  ELSE 'ok' END
WHERE to_regprocedure('public.run_rls_tests()') IS NOT NULL;

-- A funcao nao e nem deve virar SECURITY DEFINER: ela existe para rodar no
-- contexto de quem chama, que e o ponto de um teste de RLS.
SELECT CASE
  WHEN p.prosecdef IS TRUE
    THEN 'FALHOU: run_rls_tests() virou SECURITY DEFINER'
  ELSE 'ok' END
FROM pg_proc p
WHERE p.oid = to_regprocedure('public.run_rls_tests()');

-- Nao e funcao de gatilho: se algum gatilho passar a apontar para ela, o
-- raciocinio de "revogar nao quebra nada" deixa de valer e precisa ser revisto.
SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgfoid = to_regprocedure('public.run_rls_tests()') AND NOT tgisinternal
  )
    THEN 'FALHOU: run_rls_tests() passou a ser funcao de gatilho'
  ELSE 'ok' END
WHERE to_regprocedure('public.run_rls_tests()') IS NOT NULL;

-- Mais duas rotinas mortas cobertas por esta migration.

SELECT CASE
  WHEN to_regprocedure('public.dp_soft_delete_trigger()') IS NULL
    THEN 'FALHOU: funcao dp_soft_delete_trigger() ausente (nao deveria ter sido dropada)'
  ELSE 'ok' END;

SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM unnest(ARRAY['public', 'anon', 'authenticated']) AS papel(nome)
    WHERE has_function_privilege(papel.nome, to_regprocedure('public.dp_soft_delete_trigger()'), 'EXECUTE')
  )
    THEN 'FALHOU: dp_soft_delete_trigger() ainda executavel por PUBLIC/anon/authenticated'
  ELSE 'ok' END
WHERE to_regprocedure('public.dp_soft_delete_trigger()') IS NOT NULL;

SELECT CASE
  WHEN to_regprocedure('public.dp_table_template(text)') IS NULL
    THEN 'FALHOU: funcao dp_table_template(text) ausente (nao deveria ter sido dropada)'
  ELSE 'ok' END;

SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM unnest(ARRAY['public', 'anon', 'authenticated']) AS papel(nome)
    WHERE has_function_privilege(papel.nome, to_regprocedure('public.dp_table_template(text)'), 'EXECUTE')
  )
    THEN 'FALHOU: dp_table_template(text) ainda executavel por PUBLIC/anon/authenticated'
  ELSE 'ok' END
WHERE to_regprocedure('public.dp_table_template(text)') IS NOT NULL;

-- service_role nao pode perder EXECUTE nas duas (regressao de grant).
SELECT CASE
  WHEN has_function_privilege('service_role', to_regprocedure('public.dp_soft_delete_trigger()'), 'EXECUTE') IS NOT TRUE
    OR has_function_privilege('service_role', to_regprocedure('public.dp_table_template(text)'), 'EXECUTE') IS NOT TRUE
    THEN 'FALHOU: service_role perdeu EXECUTE em dp_soft_delete_trigger()/dp_table_template(text)'
  ELSE 'ok' END;

-- O grant de colaborador_id_do_usuario(uuid) e mantido de proposito.
SELECT CASE
  WHEN has_function_privilege('authenticated', to_regprocedure('public.colaborador_id_do_usuario(uuid)'), 'EXECUTE') IS NOT TRUE
    THEN 'FALHOU: colaborador_id_do_usuario(uuid) perdeu EXECUTE para authenticated'
  ELSE 'ok' END
WHERE to_regprocedure('public.colaborador_id_do_usuario(uuid)') IS NOT NULL;
