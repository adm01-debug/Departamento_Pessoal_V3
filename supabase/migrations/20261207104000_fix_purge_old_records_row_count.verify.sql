-- Etapa 234 - sidecar: prova que a retencao P3-065 existe e que o DELETE conta por ROW_COUNT.
-- Falha se: purge_old_records ausente ou sem GET DIAGNOSTICS; config_retencao/lgpd_purge_log
-- ausentes ou sem RLS; EXECUTE aberto a anon/authenticated/PUBLIC.
DO $$
DECLARE
  v_src    text;
  v_falhas text[] := ARRAY[]::text[];
BEGIN
  SELECT prosrc INTO v_src
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'purge_old_records';

  IF v_src IS NULL THEN
    RAISE EXCEPTION 'FALHOU: public.purge_old_records nao existe';
  END IF;
  IF v_src NOT LIKE '%GET DIAGNOSTICS%' THEN
    RAISE EXCEPTION 'FALHOU: purge_old_records sem GET DIAGNOSTICS — TR-16 nao corrigido';
  END IF;
  IF v_src LIKE '%EXECUTE format(%DELETE%INTO v_deleted%' THEN
    RAISE EXCEPTION 'FALHOU: purge_old_records ainda usa EXECUTE ... INTO no DELETE';
  END IF;
  IF v_src NOT LIKE '%ativo = true%' OR v_src NOT LIKE '%legal_hold = false%' THEN
    RAISE EXCEPTION 'FALHOU: purge_old_records nao exige config_retencao ativa — QA-048 reaberto';
  END IF;

  SELECT array_agg(t) INTO v_falhas
  FROM unnest(ARRAY['config_retencao','lgpd_purge_log']) AS t
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = t AND c.relrowsecurity
  );
  IF v_falhas IS NOT NULL THEN
    RAISE EXCEPTION 'FALHOU: tabela ausente ou sem RLS: %', array_to_string(v_falhas, ', ');
  END IF;

  IF has_function_privilege('anon', 'public.purge_old_records(text, integer, integer, boolean)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.purge_old_records(text, integer, integer, boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: purge_old_records executavel por anon ou authenticated';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.purge_old_records(text, integer, integer, boolean)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: service_role perdeu EXECUTE em purge_old_records';
  END IF;

  RAISE NOTICE 'OK: retencao P3-065 presente, purge_old_records conta por ROW_COUNT e so service_role executa';
END
$$;