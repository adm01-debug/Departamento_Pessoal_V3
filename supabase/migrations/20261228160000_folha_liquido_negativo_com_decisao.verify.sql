SELECT CASE WHEN
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.folha_liquido_negativo'::regclass)
  AND has_table_privilege('authenticated', 'public.folha_liquido_negativo', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.folha_liquido_negativo', 'INSERT, UPDATE, DELETE')
  AND NOT has_table_privilege('service_role', 'public.folha_liquido_negativo', 'INSERT, UPDATE, DELETE, TRUNCATE')
  AND NOT has_table_privilege('anon', 'public.folha_liquido_negativo', 'SELECT')
  AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'folha_liquido_negativo' AND cmd <> 'SELECT')
THEN 'ok' ELSE 'FALHOU: acesso às decisões de líquido negativo' END
UNION ALL
SELECT CASE WHEN
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.folhas_pagamento'::regclass
      AND tgname = 'trg_folha_negativa_nao_fecha' AND tgenabled = 'O')
  AND has_function_privilege('authenticated', 'public.registrar_liquido_negativo(uuid,uuid,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.registrar_liquido_negativo(uuid,uuid,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.folha_liquidos_negativos(uuid)', 'EXECUTE')
THEN 'ok' ELSE 'FALHOU: trava da folha com líquido negativo' END
UNION ALL
SELECT CASE WHEN (SELECT count(*) FROM pg_constraint
      WHERE conname IN ('chk_holerites_valores_nao_negativos', 'chk_folhas_totais_nao_negativos')
        AND conrelid IN ('public.holerites'::regclass, 'public.folhas_pagamento'::regclass)
        AND pg_get_constraintdef(oid) !~ 'liquido') = 2
THEN 'ok' ELSE 'FALHOU: holerite ou folha ainda recusa líquido negativo' END;
