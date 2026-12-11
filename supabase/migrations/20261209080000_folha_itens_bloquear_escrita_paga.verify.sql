-- ok so se folha_itens tem o gatilho de congelamento instalado, apontando para
-- a funcao certa, cobrindo INSERT/UPDATE/DELETE, com search_path fechado, e se
-- o gatilho do cabecalho (impedir_alteracao_folha_fechada) continua vivo.
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM pg_trigger
                    WHERE tgrelid = 'public.folha_itens'::regclass
                      AND tgname = 'trg_folha_itens_bloquear_pos_pagamento'
                      AND NOT tgisinternal)
    THEN 'FALHOU: gatilho trg_folha_itens_bloquear_pos_pagamento ausente'
  WHEN NOT EXISTS (SELECT 1 FROM pg_proc pr
                    WHERE pr.oid = to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()'))
    THEN 'FALHOU: funcao fn_folha_itens_bloquear_pos_pagamento() ausente'
  WHEN NOT EXISTS (SELECT 1 FROM pg_trigger t
                     WHERE t.tgrelid = 'public.folha_itens'::regclass
                       AND t.tgname = 'trg_folha_itens_bloquear_pos_pagamento'
                       AND t.tgfoid = to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()'))
    THEN 'FALHOU: gatilho aponta para funcao diferente'
  WHEN EXISTS (SELECT 1 FROM pg_trigger
                WHERE tgrelid = 'public.folha_itens'::regclass
                  AND tgname = 'trg_folha_itens_bloquear_pos_pagamento'
                  AND (tgtype::int & 2) = 0)
    THEN 'FALHOU: gatilho nao e BEFORE'
  WHEN EXISTS (SELECT 1 FROM pg_trigger
                WHERE tgrelid = 'public.folha_itens'::regclass
                  AND tgname = 'trg_folha_itens_bloquear_pos_pagamento'
                  AND (tgtype::int & 4) = 0)
    THEN 'FALHOU: gatilho nao dispara em INSERT'
  WHEN EXISTS (SELECT 1 FROM pg_trigger
                WHERE tgrelid = 'public.folha_itens'::regclass
                  AND tgname = 'trg_folha_itens_bloquear_pos_pagamento'
                  AND (tgtype::int & 16) = 0)
    THEN 'FALHOU: gatilho nao dispara em UPDATE'
  WHEN EXISTS (SELECT 1 FROM pg_trigger
                WHERE tgrelid = 'public.folha_itens'::regclass
                  AND tgname = 'trg_folha_itens_bloquear_pos_pagamento'
                  AND (tgtype::int & 8) = 0)
    THEN 'FALHOU: gatilho nao dispara em DELETE'
  WHEN NOT EXISTS (SELECT 1 FROM pg_proc pr
                    WHERE pr.oid = to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()')
                      AND pr.proconfig::text LIKE '%search_path=public, pg_temp%')
    THEN 'FALHOU: funcao sem SET search_path = public, pg_temp'
  WHEN NOT EXISTS (SELECT 1 FROM pg_proc pr
                    WHERE pr.oid = to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()')
                      AND pg_get_functiondef(pr.oid) LIKE '%status_pagamento%pago%')
    THEN 'FALHOU: funcao nao trata status_pagamento pago'
  WHEN NOT EXISTS (SELECT 1 FROM pg_trigger
                    WHERE tgrelid = 'public.folhas_pagamento'::regclass
                      AND tgname = 'trg_impedir_alteracao_folha_fechada' AND NOT tgisinternal)
    THEN 'FALHOU: gatilho do cabecalho (trg_impedir_alteracao_folha_fechada) foi removido'
  WHEN NOT EXISTS (SELECT 1 FROM pg_trigger
                    WHERE tgrelid = 'public.folha_itens'::regclass
                      AND tgname = 'trg_sync_holerite_folha_item' AND NOT tgisinternal)
    THEN 'FALHOU: gatilho de espelho do holerite (trg_sync_holerite_folha_item) desapareceu'
  ELSE 'ok'
END;
