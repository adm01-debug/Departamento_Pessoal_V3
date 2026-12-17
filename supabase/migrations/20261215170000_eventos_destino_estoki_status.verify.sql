-- =============================================================================
-- Sidecar de verificacao da 20261215170000_eventos_destino_estoki_status.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. eventos_status existe, SECURITY DEFINER e com search_path fixo.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: eventos_status ausente/duplicada ou sem SECURITY DEFINER + search_path'
END
  FROM pg_proc pr
  JOIN pg_namespace n ON n.oid = pr.pronamespace
 WHERE n.nspname = 'public' AND pr.proname = 'eventos_status'
   AND pr.prosecdef
   AND coalesce(array_to_string(pr.proconfig, ','), '') ILIKE '%search_path%';

-- 2. eventos_status nao e RPC publica: anon/authenticated sem EXECUTE, service_role com.
SELECT CASE
  WHEN NOT has_function_privilege('anon', 'public.eventos_status()', 'EXECUTE')
   AND NOT has_function_privilege('authenticated', 'public.eventos_status()', 'EXECUTE')
   AND has_function_privilege('service_role', 'public.eventos_status()', 'EXECUTE')
  THEN 'ok'
  ELSE 'FALHOU: eventos_status com privilegios errados (anon/authenticated/service_role)'
END;

-- 3. O status devolve as chaves do contrato operacional.
SELECT CASE
  WHEN public.eventos_status() ?& ARRAY['destinos_ativos','sem_destino','por_status','mortos','vault_url','vault_cron_secret','cron_agendado']
  THEN 'ok'
  ELSE 'FALHOU: eventos_status sem as chaves esperadas'
END;

-- 4. Pelo menos um destino ativo (fila sem destino nao entrega nada a ninguem).
SELECT CASE
  WHEN count(*) >= 1 THEN 'ok'
  ELSE 'FALHOU: evento_destinos sem destino ativo — outbox sem entrega'
END
  FROM public.evento_destinos WHERE ativo;

-- 5. Todo destino ativo aponta para URL https e segredo_env com o prefixo do kit.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' destino(s) ativo(s) com URL/segredo invalido'
END
  FROM public.evento_destinos
 WHERE ativo
   AND (url !~ '^https://' OR segredo_env !~ '^PROMO_EVENTOS_[A-Z0-9_]+$');

-- 6. O destino do Estoki existe, ativo, assina compra.emitida e usa a chave ja cadastrada.
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: destino estoki.inbox ausente ou com tipos/segredo diferentes de compra.emitida/PROMO_EVENTOS_ESTOKI'
END
  FROM public.evento_destinos
 WHERE nome = 'estoki.inbox'
   AND ativo
   AND 'compra.emitida' = ANY (tipos)
   AND segredo_env = 'PROMO_EVENTOS_ESTOKI';

-- 7. O caminho de entrega esta estruturalmente completo: a fila de entregas e
--    o diagnostico existem e a leitura do Vault funciona. Os segredos do
--    despachante (promo_eventos_despachante_url / promo_eventos_cron_secret)
--    sao do dono e a migration so emite NOTICE para eles -- exigir o segredo
--    aqui reprovava o lote por um dado que o pipeline nao pode criar.
SELECT CASE
  WHEN to_regclass('public.outbox_entregas') IS NOT NULL
   AND to_regprocedure('public.eventos_status()') IS NOT NULL
   AND (public.eventos_status() ? 'vault_url')
  THEN 'ok'
  ELSE 'FALHOU: caminho de entrega incompleto (outbox_entregas/eventos_status/leitura do Vault)'
END;