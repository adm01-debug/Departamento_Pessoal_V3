-- QA-048: falha se `authenticated` (ou anon) ainda puder executar a funcao de
-- expurgo, ou se a guarda de `config_retencao` voltar a ser condicional.
DO $$
DECLARE
  v_oid OID;
  corpo TEXT;
BEGIN
  SELECT p.oid INTO v_oid
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'purge_old_records'
    AND pg_get_function_identity_arguments(p.oid) = 'p_tabela text, p_dias integer, p_batch_size integer, p_dry_run boolean';

  IF v_oid IS NULL THEN
    RAISE NOTICE 'QA-048: purge_old_records nao existe neste ambiente — verify sem objeto.';
    RETURN;
  END IF;

  IF has_function_privilege('authenticated', v_oid, 'EXECUTE')
     OR has_function_privilege('anon', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'QA-048: authenticated/anon ainda tem EXECUTE em purge_old_records';
  END IF;

  IF NOT has_function_privilege('service_role', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'QA-048: service_role perdeu EXECUTE em purge_old_records (o cron pararia)';
  END IF;

  SELECT pg_get_functiondef(v_oid) INTO corpo;
  IF corpo NOT LIKE '%config_retencao%' THEN
    RAISE EXCEPTION 'QA-048: a guarda de config_retencao sumiu do corpo';
  END IF;
END $$;
