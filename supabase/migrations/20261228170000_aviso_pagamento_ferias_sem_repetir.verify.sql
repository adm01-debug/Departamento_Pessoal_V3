-- ok = o aviso confere se já foi dado e só o agendador chama a função.
SELECT CASE WHEN EXISTS (
  SELECT 1 FROM pg_proc p
   WHERE p.oid = to_regprocedure('public.notificar_ferias_pagamento_d5()')
     AND p.prosecdef
     AND p.prosrc LIKE '%WHERE NOT EXISTS%'
     AND p.prosrc LIKE '%CURRENT_DATE - 7%'
     AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
     AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
) THEN 'ok' ELSE 'FALHOU: aviso de pagamento de férias' END;
