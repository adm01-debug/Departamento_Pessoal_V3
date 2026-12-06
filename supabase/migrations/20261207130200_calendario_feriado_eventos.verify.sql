-- Sidecar de 20261207130200_calendario_feriado_eventos.sql (RB-006 + RB-005).
DO $$
DECLARE
  v_fn text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger
     WHERE tgrelid = 'public.feriados'::regclass
       AND tgname = 'trg_feriados_publicar_evento'
       AND tgenabled = 'O' AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'verify: gatilho trg_feriados_publicar_evento ausente ou desligado';
  END IF;

  FOREACH v_fn IN ARRAY ARRAY[
    'public.calendario_versao_lista(uuid)',
    'public.feriados_publicar_evento()'
  ] LOOP
    IF to_regprocedure(v_fn) IS NULL THEN
      RAISE EXCEPTION 'verify: função % ausente', v_fn;
    END IF;
    IF has_function_privilege('anon', v_fn, 'EXECUTE') OR has_function_privilege('authenticated', v_fn, 'EXECUTE') THEN
      RAISE EXCEPTION 'verify: anon/authenticated executam %', v_fn;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc
                    WHERE oid = to_regprocedure(v_fn) AND proconfig @> ARRAY['search_path=""']) THEN
      RAISE EXCEPTION 'verify: % sem search_path fixo', v_fn;
    END IF;
  END LOOP;
END $$;
