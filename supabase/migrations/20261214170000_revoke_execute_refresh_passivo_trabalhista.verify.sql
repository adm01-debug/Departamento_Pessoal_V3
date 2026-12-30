-- Contrato do gate de sidecars (canonical-migrations.yml): a saida roda com
-- `psql -At` e reprova qualquer linha nao vazia diferente de `ok`.
--
-- Estado esperado depois de 20261214170000: a funcao existe, continua
-- SECURITY DEFINER, nenhum papel de API executa e service_role executa.

SELECT CASE
  WHEN to_regprocedure('public.refresh_passivo_trabalhista()') IS NULL
    THEN 'FALHOU: funcao refresh_passivo_trabalhista() ausente'
  ELSE 'ok' END;

SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM unnest(ARRAY['public', 'anon', 'authenticated']) AS papel(nome)
    WHERE has_function_privilege(papel.nome,
          to_regprocedure('public.refresh_passivo_trabalhista()'), 'EXECUTE')
  )
    THEN 'FALHOU: refresh_passivo_trabalhista() ainda executavel por PUBLIC/anon/authenticated'
  WHEN NOT has_function_privilege('service_role',
          to_regprocedure('public.refresh_passivo_trabalhista()'), 'EXECUTE')
    THEN 'FALHOU: service_role perdeu o EXECUTE de refresh_passivo_trabalhista()'
  ELSE 'ok' END
WHERE to_regprocedure('public.refresh_passivo_trabalhista()') IS NOT NULL;
