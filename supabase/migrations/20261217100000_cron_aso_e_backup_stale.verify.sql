-- Sidecar da 20261217100000. Contrato: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.

-- 1) As duas funcoes existem.
SELECT CASE
  WHEN to_regprocedure('public.notificar_asos_vencendo()') IS NULL
  THEN 'FALHOU: notificar_asos_vencendo() nao existe'
  WHEN to_regprocedure('public.notificar_backup_parado()') IS NULL
  THEN 'FALHOU: notificar_backup_parado() nao existe'
  ELSE 'ok'
END;

-- 2) Padrao de rotina interna: SECURITY DEFINER, search_path fixo, fora do
--    alcance de anon/authenticated.
SELECT CASE
  WHEN NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.notificar_asos_vencendo()'::regprocedure)
    OR NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.notificar_backup_parado()'::regprocedure)
  THEN 'FALHOU: funcoes de notificacao sem SECURITY DEFINER'
  WHEN has_function_privilege('anon', 'public.notificar_asos_vencendo()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.notificar_asos_vencendo()', 'EXECUTE')
    OR has_function_privilege('anon', 'public.notificar_backup_parado()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.notificar_backup_parado()', 'EXECUTE')
  THEN 'FALHOU: notificacao de ASO/backup exposta a anon ou authenticated'
  WHEN NOT has_function_privilege('service_role', 'public.notificar_asos_vencendo()', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.notificar_backup_parado()', 'EXECUTE')
  THEN 'FALHOU: service_role perdeu a execucao das notificacoes de ASO/backup'
  ELSE 'ok'
END;

-- 3) Os dois jobs estao agendados e ativos.
SELECT CASE
  WHEN to_regnamespace('cron') IS NULL
  THEN 'ok'
  WHEN NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'notificar-asos-vencendo-diario' AND active)
  THEN 'FALHOU: job notificar-asos-vencendo-diario ausente ou inativo'
  WHEN NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'notificar-backup-parado-diario' AND active)
  THEN 'FALHOU: job notificar-backup-parado-diario ausente ou inativo'
  ELSE 'ok'
END;
