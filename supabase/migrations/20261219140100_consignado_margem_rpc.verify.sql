DO $verify$
DECLARE
  v_src text;
  v_secdef boolean;
BEGIN
  SELECT p.prosrc, p.prosecdef INTO v_src, v_secdef
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'qa145_criar_consignado_com_margem';

  IF v_src IS NULL THEN
    RAISE EXCEPTION 'funcao public.qa145_criar_consignado_com_margem ausente';
  END IF;
  IF NOT v_secdef THEN
    RAISE EXCEPTION 'funcao deveria ser SECURITY DEFINER';
  END IF;
  IF position('pg_advisory_xact_lock' in v_src) = 0 THEN
    RAISE EXCEPTION 'funcao sem pg_advisory_xact_lock — a corrida continua aberta';
  END IF;
  IF position('MARGIN_EXCEEDED' in v_src) = 0 THEN
    RAISE EXCEPTION 'funcao nao recusa por margem';
  END IF;
  IF has_function_privilege('anon', 'public.qa145_criar_consignado_com_margem(uuid, uuid, text, numeric, int, numeric, numeric, numeric, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon nao deveria executar a RPC de consignado';
  END IF;
END
$verify$;
