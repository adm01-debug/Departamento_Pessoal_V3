SELECT CASE
  WHEN (SELECT prosrc FROM pg_proc WHERE oid = 'public.colaboradores_publicar_evento()'::regprocedure) !~ 'clock_timestamp'
    THEN 'FALHOU: desligamento repetido no mesmo dia nao avisa'
  WHEN has_function_privilege('anon', 'public.colaboradores_publicar_evento()', 'EXECUTE')
    THEN 'FALHOU: funcao do gatilho aberta'
  ELSE 'ok' END;
