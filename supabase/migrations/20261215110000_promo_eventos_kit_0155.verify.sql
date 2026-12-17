-- =============================================================================
-- Sidecar de verificacao da 20261215110000_promo_eventos_kit_0155.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. As 5 tabelas do kit existem com RLS ligada.
SELECT CASE
  WHEN count(*) = 5 THEN 'ok'
  ELSE 'FALHOU: tabelas do kit com RLS = ' || count(*)::text || ' de 5'
END
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relname IN ('evento_destinos', 'outbox', 'outbox_entregas', 'evento_inbox', 'evento_publicacao_falha')
   AND c.relrowsecurity;

-- 2. As 7 funcoes do kit 0.15.5 existem (eventos_publicar com 6 argumentos).
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: funcao ausente: ' || string_agg(f, ', ' ORDER BY f)
END
  FROM unnest(ARRAY[
         'public.eventos_publicar(text, text, jsonb, jsonb, text, integer)',
         'public.eventos_reservar_lote(integer)',
         'public.eventos_finalizar(uuid, text, boolean, text)',
         'public.eventos_receber(uuid, text, text, timestamp with time zone, jsonb, jsonb)',
         'public.eventos_reenfileirar(uuid, text)',
         'public.eventos_reprocessar_entrada(uuid)',
         'public.eventos_reenviar_janela(text, timestamp with time zone, timestamp with time zone)'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NULL;

-- 3. A assinatura antiga de 5 argumentos saiu (com as duas, a chamada ficaria ambigua).
SELECT CASE
  WHEN to_regprocedure('public.eventos_publicar(text, text, jsonb, jsonb, text)') IS NULL THEN 'ok'
  ELSE 'FALHOU: eventos_publicar de 5 argumentos ainda existe'
END;

-- 4. Nem anon nem authenticated executam nenhuma eventos_*.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: anon/authenticated executam: ' || string_agg(p.proname, ', ' ORDER BY p.proname)
END
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname LIKE 'eventos\_%'
   AND (has_function_privilege('anon', p.oid, 'EXECUTE')
        OR has_function_privilege('authenticated', p.oid, 'EXECUTE'));

-- 5. Nem anon nem authenticated leem a view de saude nem a tabela de falhas.
SELECT CASE
  WHEN has_table_privilege('anon', 'public.evento_fila_saude', 'SELECT')
    OR has_table_privilege('authenticated', 'public.evento_fila_saude', 'SELECT')
    OR has_table_privilege('anon', 'public.evento_publicacao_falha', 'SELECT')
    OR has_table_privilege('authenticated', 'public.evento_publicacao_falha', 'SELECT')
  THEN 'FALHOU: view de saude ou evento_publicacao_falha exposta'
  ELSE 'ok'
END;

-- 6. O cron do despachante enxerga o status 'erro' (onde pg_cron existe).
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM pg_catalog.pg_extension WHERE extname = 'pg_cron') THEN 'ok'
  WHEN (SELECT count(*) FROM cron.job
         WHERE jobname = 'eventos-despachante-1min' AND active
           AND command LIKE '%''erro''%') = 1 THEN 'ok'
  ELSE 'FALHOU: cron eventos-despachante-1min ausente, inativo ou sem o status erro'
END;
