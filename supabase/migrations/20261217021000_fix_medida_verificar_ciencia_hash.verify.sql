-- Sidecar da 20261217021000. Contrato: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.

-- 1. A funcao existe com a assinatura esperada.
SELECT CASE
  WHEN to_regprocedure('public.medida_verificar_ciencia_hash(text)') IS NULL
  THEN 'FALHOU: medida_verificar_ciencia_hash(text) nao existe'
  ELSE 'ok'
END;

-- 2. O corpo nao referencia mais a coluna inexistente e passou a usar a certa.
SELECT CASE
  WHEN prosrc LIKE '%hash_comprovante%'
  THEN 'FALHOU: corpo ainda referencia hash_comprovante'
  WHEN prosrc NOT LIKE '%assinatura_hash%'
  THEN 'FALHOU: corpo nao referencia assinatura_hash'
  ELSE 'ok'
END
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'medida_verificar_ciencia_hash'
  AND p.pronargs = 1;

-- 3. Continua SECURITY DEFINER com search_path fixo.
SELECT CASE
  WHEN NOT prosecdef THEN 'FALHOU: perdeu SECURITY DEFINER'
  WHEN proconfig IS NULL OR NOT ('search_path=public' = ANY (proconfig))
  THEN 'FALHOU: perdeu search_path=public'
  ELSE 'ok'
END
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'medida_verificar_ciencia_hash'
  AND p.pronargs = 1;

-- 4. Os grants da verificacao publica continuam de pe.
SELECT CASE
  WHEN NOT has_function_privilege('anon', 'public.medida_verificar_ciencia_hash(text)', 'EXECUTE')
  THEN 'FALHOU: anon perdeu a execucao (a verificacao e publica)'
  WHEN NOT has_function_privilege('authenticated', 'public.medida_verificar_ciencia_hash(text)', 'EXECUTE')
  THEN 'FALHOU: authenticated perdeu a execucao'
  WHEN NOT has_function_privilege('service_role', 'public.medida_verificar_ciencia_hash(text)', 'EXECUTE')
  THEN 'FALHOU: service_role perdeu a execucao'
  ELSE 'ok'
END;

-- 5. Prova que o SELECT do corpo resolve de verdade: a mesma consulta, com o
--    mesmo join e a mesma coluna. Antes da correcao esta linha falhava com
--    42703 (column mct.hash_comprovante does not exist). Nao chama a RPC de
--    proposito: ela grava em ciencia_rate_limits (efeito colateral num gate).
SELECT CASE
  WHEN EXISTS (
    SELECT 1
    FROM public.medidas_ciencia_tokens mct
    JOIN public.medidas_disciplinares md ON md.id = mct.medida_id
    JOIN public.empresas e ON e.id = md.empresa_id
    WHERE mct.assinatura_hash = repeat('f', 64)
      AND mct.used_at IS NOT NULL
  )
  THEN 'FALHOU: hash de teste nao deveria existir'
  ELSE 'ok'
END;
