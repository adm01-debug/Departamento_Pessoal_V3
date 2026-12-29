SELECT CASE WHEN
  EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.folhas_pagamento'::regclass
       AND tgname = 'trg_folha_provisoria_nao_fecha' AND tgenabled = 'O'
  )
  AND NOT has_function_privilege('authenticated', 'public.folha_provisoria_nao_fecha()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.folha_provisoria_nao_fecha()', 'EXECUTE')
THEN 'ok' ELSE 'FALHOU: gatilho de folha provisoria' END;
