-- Sidecar de 20261207130000_promo_eventos_kit.sql (kit de eventos do promo-tarefas, RB-004/RB-006).
DO $$
DECLARE
  v_tab text;
  v_fn  text;
BEGIN
  FOREACH v_tab IN ARRAY ARRAY['evento_destinos', 'outbox', 'outbox_entregas', 'evento_inbox'] LOOP
    IF to_regclass('public.' || v_tab) IS NULL THEN
      RAISE EXCEPTION 'verify: tabela public.% ausente', v_tab;
    END IF;
    IF NOT (SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid = to_regclass('public.' || v_tab)) THEN
      RAISE EXCEPTION 'verify: RLS desligada em public.%', v_tab;
    END IF;
    IF has_table_privilege('anon', 'public.' || v_tab, 'SELECT')
       OR has_table_privilege('authenticated', 'public.' || v_tab, 'SELECT')
       OR has_table_privilege('authenticated', 'public.' || v_tab, 'INSERT') THEN
      RAISE EXCEPTION 'verify: anon/authenticated com acesso a public.%', v_tab;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname = 'public' AND tablename = v_tab) THEN
      RAISE EXCEPTION 'verify: public.% deveria ficar sem policy (só service_role)', v_tab;
    END IF;
  END LOOP;

  FOREACH v_fn IN ARRAY ARRAY[
    'public.eventos_publicar(text, text, jsonb, jsonb, text)',
    'public.eventos_reservar_lote(integer)',
    'public.eventos_finalizar(uuid, text, boolean, text)',
    'public.eventos_receber(uuid, text, text, timestamp with time zone, jsonb, jsonb)'
  ] LOOP
    IF to_regprocedure(v_fn) IS NULL THEN
      RAISE EXCEPTION 'verify: função % ausente', v_fn;
    END IF;
    IF has_function_privilege('anon', v_fn, 'EXECUTE') OR has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'verify: anon/authenticated executam %', v_fn;
    END IF;
    IF NOT has_function_privilege('service_role', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'verify: service_role sem EXECUTE em %', v_fn;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc
                    WHERE oid = to_regprocedure(v_fn) AND prosecdef
                      AND proconfig @> ARRAY['search_path=""']) THEN
      RAISE EXCEPTION 'verify: % sem SECURITY DEFINER + search_path fixo', v_fn;
    END IF;
  END LOOP;
END $$;
