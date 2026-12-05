SELECT CASE WHEN EXISTS (
  SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'pagar_desligamento'
    AND p.prosrc LIKE '%etapa = ''concluido''%'
    AND p.prosrc NOT LIKE '%etapa = ''finalizado''%')
THEN 'ok' ELSE 'FALHOU: pagar_desligamento ainda grava etapa que o CHECK nao aceita' END;
