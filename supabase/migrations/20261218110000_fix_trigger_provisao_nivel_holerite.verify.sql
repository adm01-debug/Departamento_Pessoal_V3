-- Sidecar da 20261218110000. Contrato: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
--
-- A migration troca o provisionamento de folhas_pagamento (folha da EMPRESA, sem
-- colaborador_id — o trigger antigo lia NEW.colaborador_id e falhava em 100% das
-- execucoes, engolido por EXCEPTION WHEN OTHERS) por provisionamento no holerite
-- (que tem colaborador_id e total_proventos por pessoa).
--
-- O que precisa estar verdadeiro no banco vivo:
--   1. provisionar_holerite(uuid) existe e e SECURITY DEFINER com search_path fixo.
--   2. O trigger de provisao vive em holerites, nao em folhas_pagamento.
--   3. O trigger quebrado de folhas_pagamento nao existe mais.
--   4. A tabela de destino aceita upsert por (empresa_id, colaborador_id, competencia).

-- 1. Funcao de provisionamento por holerite existe, protegida e com search_path fixo.
SELECT CASE
  WHEN to_regprocedure('public.provisionar_holerite(uuid)') IS NULL
    THEN 'FALHOU: public.provisionar_holerite(uuid) ausente — provisionamento por colaborador nao aplicado'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'provisionar_holerite'
       AND p.prosecdef
       AND EXISTS (SELECT 1 FROM unnest(COALESCE(p.proconfig, '{}')) c WHERE c LIKE 'search_path=%')
  )
    THEN 'FALHOU: provisionar_holerite fora do padrao (SECURITY DEFINER + search_path obrigatorios)'
  ELSE 'ok'
END;

-- 2. O trigger de provisao mora em holerites.
SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_proc p ON p.oid = t.tgfoid
     WHERE c.relname = 'holerites' AND t.tgname = 'trigger_provisao_holerite' AND NOT t.tgisinternal
  )
    THEN 'FALHOU: trigger trigger_provisao_holerite ausente em holerites — provisao nunca disparara'
  WHEN (SELECT p.proname FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
         WHERE t.tgname = 'trigger_provisao_holerite' AND NOT t.tgisinternal) <> 'calcular_provisao_do_holerite'
    THEN 'FALHOU: trigger_provisao_holerite aponta para funcao inesperada'
  ELSE 'ok'
END;

-- 3. O trigger impossivel de folhas_pagamento foi removido.
SELECT CASE
  WHEN EXISTS (
    SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
     WHERE c.relname = 'folhas_pagamento' AND t.tgname = 'trigger_gerar_provisao' AND NOT t.tgisinternal
  )
    THEN 'FALHOU: trigger_gerar_provisao ainda existe em folhas_pagamento e volta a falhar em 100% das folhas'
  ELSE 'ok'
END;

-- 4. O upsert da funcao tem lastro: a chave (empresa_id, colaborador_id, competencia)
--    e unica em provisoes_folha, senao o ON CONFLICT aborta a gravacao.
SELECT CASE
  WHEN to_regclass('public.provisoes_folha') IS NULL
    THEN 'FALHOU: public.provisoes_folha ausente'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_index i
      JOIN pg_class c ON c.oid = i.indrelid
     WHERE c.relname = 'provisoes_folha' AND i.indisunique
       AND (SELECT array_agg(a.attname ORDER BY a.attname)
              FROM unnest(i.indkey) k JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = k)::text
           = '{colaborador_id,competencia,empresa_id}'
  )
    THEN 'FALHOU: provisoes_folha sem unicidade (empresa_id, colaborador_id, competencia) — ON CONFLICT da migration aborta'
  ELSE 'ok'
END;