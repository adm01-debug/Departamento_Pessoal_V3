-- Sidecar de verificacao da 20261128140000 (somente leitura).
-- Prova, no catalogo pos-apply, que a folha automatica tem fonte unica e que
-- os tres parametros gravados pela tela sao lidos por ela.
SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
      JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'empresas_folha_automatica'
       AND p.prosecdef
  ) THEN 'FALHOU: empresas_folha_automatica ausente ou sem SECURITY DEFINER'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
      JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'empresas_folha_automatica'
       AND p.prosrc LIKE '%folha.dia_fechamento%'
       AND p.prosrc LIKE '%folha.dia_pagamento%'
       AND p.prosrc LIKE '%folha.calculo_automatico%'
  ) THEN 'FALHOU: empresas_folha_automatica nao le os tres parametros de folha'
  WHEN has_function_privilege('anon', 'public.empresas_folha_automatica(text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.empresas_folha_automatica(text)', 'EXECUTE')
  THEN 'FALHOU: empresas_folha_automatica continua executavel por anon/authenticated'
  WHEN NOT has_function_privilege('service_role', 'public.empresas_folha_automatica(text)', 'EXECUTE')
  THEN 'FALHOU: service_role sem EXECUTE em empresas_folha_automatica'
  ELSE 'ok'
END;

