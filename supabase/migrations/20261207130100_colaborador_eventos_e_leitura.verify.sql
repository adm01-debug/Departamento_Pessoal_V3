-- Sidecar de 20261207130100_colaborador_eventos_e_leitura.sql (RB-006).
DO $$
DECLARE
  v_fn text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger
     WHERE tgrelid = 'public.colaboradores'::regclass
       AND tgname = 'trg_colaboradores_publicar_evento'
       AND tgenabled = 'O' AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'verify: gatilho trg_colaboradores_publicar_evento ausente ou desligado';
  END IF;

  FOREACH v_fn IN ARRAY ARRAY[
    'public.colaborador_contrato(public.colaboradores)',
    'public.colaboradores_publicar_evento()',
    'public.colaboradores_leitura(uuid, timestamp with time zone, uuid, integer, uuid[], boolean)',
    'public.departamentos_leitura(uuid)',
    'public.cargos_leitura(uuid)'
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

  -- cron.job só existe com pg_cron: consulta dinâmica para o bloco compilar sem ele.
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_extension WHERE extname = 'pg_cron')
     AND EXISTS (SELECT 1 FROM pg_catalog.pg_extension WHERE extname = 'pg_net') THEN
    EXECUTE $q$SELECT count(*) FROM cron.job WHERE jobname = 'eventos-despachante-1min' AND active$q$ INTO v_fn;
    IF v_fn <> '1' THEN
      RAISE EXCEPTION 'verify: cron eventos-despachante-1min ausente ou inativo';
    END IF;
  END IF;
END $$;
