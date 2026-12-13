-- =============================================================================
-- Sidecar de verificacao da 20261214160000_folha_recursao_policies.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. Nenhuma policy de folha_itens le folhas_pagamento E folhas_pagamento le
--    folha_itens ao mesmo tempo (o ciclo que travava a folha). Depois do fix
--    apenas folha_itens referencia folhas_pagamento (uma direcao, sem laco).
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ciclo folhas_pagamento <-> folha_itens ainda presente em ' || count(*)::text || ' policy(ies)'
END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND tablename = 'folhas_pagamento'
   AND (coalesce(qual, '') || coalesce(with_check, '')) ILIKE '%folha_itens%';

-- 2. folhas_pagamento_self_read existe, e SELECT, e usa a funcao DEFINER.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: folhas_pagamento_self_read ausente ou duplicada'
END
  FROM pg_policies
 WHERE schemaname = 'public' AND tablename = 'folhas_pagamento'
   AND policyname = 'folhas_pagamento_self_read' AND cmd = 'SELECT'
   AND coalesce(qual, '') ILIKE '%folha_do_colaborador%';

-- 3. folha_itens_self_read voltou para a forma versionada (sou_o_colaborador).
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: folha_itens_self_read nao usa sou_o_colaborador'
END
  FROM pg_policies
 WHERE schemaname = 'public' AND tablename = 'folha_itens'
   AND policyname = 'folha_itens_self_read' AND cmd = 'SELECT'
   AND coalesce(qual, '') ILIKE '%sou_o_colaborador%';

-- 4. A funcao nova e SECURITY DEFINER com search_path fixo (nao pode rodar com
--    o search_path do chamador nem herdar RLS da tabela lida).
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: folha_do_colaborador ausente ou nao e SECURITY DEFINER'
END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname = 'folha_do_colaborador'
   AND p.prosecdef
   AND coalesce(array_to_string(p.proconfig, ','), '') ILIKE '%search_path%';

-- 5. A leitura que travava agora responde: como `authenticated`, contar as tres
--    tabelas da folha nao pode levantar erro. Execute sob SET LOCAL ROLE.