-- =============================================================================
-- Sidecar de verificacao da 20261224200000_promo_eventos_kit_0201.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. As tabelas do kit existem com RLS ligada.
SELECT CASE
  WHEN count(*) = 7 THEN 'ok'
  ELSE 'FALHOU: tabelas do kit com RLS = ' || count(*)::text || ' de 7'
END
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relname IN ('evento_destinos', 'outbox', 'outbox_entregas', 'evento_inbox',
                     'evento_publicacao_falha', 'evento_inbox_erros', 'contratos_produzidos')
   AND c.relrowsecurity;

-- 2. As funcoes do kit 0.20.1 existem.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: funcao ausente: ' || string_agg(f, ', ' ORDER BY f)
END
  FROM unnest(ARRAY[
         'public.eventos_publicar(text, text, jsonb, jsonb, text, integer)',
         'public.eventos_reservar_lote(integer)',
         'public.eventos_finalizar(uuid, text, boolean, text)',
         'public.eventos_receber(uuid, text, text, timestamp with time zone, jsonb, jsonb, text)',
         'public.eventos_reenfileirar(uuid, text)',
         'public.eventos_reprocessar_entrada(uuid)',
         'public.eventos_reenviar_janela(text, timestamp with time zone, timestamp with time zone)',
         'public.eventos_rota_testar(text, text)',
         'public.eventos_cron_valido(text)'
       ]) AS a(f)
 WHERE to_regprocedure(f) IS NULL;

-- 3. eventos_receber tem uma assinatura so (a de 6 argumentos saiu).
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: eventos_receber com ' || count(*)::text || ' assinaturas'
END
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname = 'eventos_receber';

-- 4. eventos_publicar devolve text e continua com uma assinatura so.
SELECT CASE
  WHEN count(*) = 1 AND min(pg_catalog.format_type(p.prorettype, NULL)) = 'text' THEN 'ok'
  ELSE 'FALHOU: eventos_publicar com ' || count(*)::text || ' assinatura(s) ou retorno diferente de text'
END
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname = 'eventos_publicar';

-- 5. Nem anon nem authenticated executam nenhuma eventos_*.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: anon/authenticated executam: ' || string_agg(p.proname, ', ' ORDER BY p.proname)
END
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname LIKE 'eventos\_%'
   AND (has_function_privilege('anon', p.oid, 'EXECUTE')
        OR has_function_privilege('authenticated', p.oid, 'EXECUTE'));

-- 6. Nem anon nem authenticated leem as visoes de saude nem as tabelas do kit.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: exposto a anon/authenticated: ' || string_agg(r, ', ' ORDER BY r)
END
  FROM unnest(ARRAY['evento_fila_saude', 'evento_rota_saude', 'evento_rota_entrada',
                    'evento_publicacao_falha', 'evento_inbox_erros', 'outbox', 'outbox_entregas',
                    'evento_destinos', 'evento_inbox']) AS a(r)
 WHERE to_regclass('public.' || r) IS NULL
    OR has_table_privilege('anon', 'public.' || r, 'SELECT')
    OR has_table_privilege('authenticated', 'public.' || r, 'SELECT');

-- 7. Os destinos cadastrados continuam la.
SELECT CASE
  WHEN count(*) >= 2 THEN 'ok'
  ELSE 'FALHOU: evento_destinos com ' || count(*)::text || ' linha(s), esperado ao menos 2'
END
  FROM public.evento_destinos;

-- 8. O cron do despachante segue ativo e enxergando 'erro' (onde pg_cron existe).
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM pg_catalog.pg_extension WHERE extname = 'pg_cron') THEN 'ok'
  WHEN (SELECT count(*) FROM cron.job
         WHERE jobname = 'eventos-despachante-1min' AND active
           AND command LIKE '%''erro''%') = 1 THEN 'ok'
  ELSE 'FALHOU: cron eventos-despachante-1min ausente, inativo ou sem o status erro'
END;
