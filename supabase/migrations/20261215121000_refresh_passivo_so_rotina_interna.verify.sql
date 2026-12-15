-- Sidecar da 20261215121000. Contrato: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE
  WHEN to_regprocedure('public.refresh_passivo_trabalhista()') IS NULL THEN 'ok'
  WHEN has_function_privilege('anon', 'public.refresh_passivo_trabalhista()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.refresh_passivo_trabalhista()', 'EXECUTE')
  THEN 'FALHOU: refresh_passivo_trabalhista ainda fora do padrao de rotina interna'
  WHEN NOT has_function_privilege('service_role', 'public.refresh_passivo_trabalhista()', 'EXECUTE')
  THEN 'FALHOU: service_role perdeu a execucao de refresh_passivo_trabalhista'
  ELSE 'ok'
END;
