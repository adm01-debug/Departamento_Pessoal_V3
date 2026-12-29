SELECT CASE WHEN
  EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'public.notificar_ferias_sem_aprovacao()'::regprocedure AND prosecdef)
  AND NOT has_function_privilege('authenticated', 'public.notificar_ferias_sem_aprovacao()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.notificar_ferias_sem_aprovacao()', 'EXECUTE')
  AND (SELECT count(*) FROM cron.job WHERE jobname = 'notificar-ferias-sem-aprovacao' AND active) = 1
THEN 'ok' ELSE 'FALHOU: aviso de férias sem aprovação' END;
