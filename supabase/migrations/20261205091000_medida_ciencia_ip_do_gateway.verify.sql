-- Sidecar de 20261205091000_medida_ciencia_ip_do_gateway.sql.
DO $$
DECLARE
  v_def text;
  v_oid oid;
BEGIN
  SELECT p.oid, pg_get_functiondef(p.oid) INTO v_oid, v_def
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'medida_registrar_ciencia_publica';

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'verify: funcao medida_registrar_ciencia_publica ausente';
  END IF;

  IF position('x-forwarded-for' in v_def) = 0 THEN
    RAISE EXCEPTION 'verify: IP nao e derivado do gateway (x-forwarded-for ausente)';
  END IF;

  IF position('service_role' in v_def) = 0 THEN
    RAISE EXCEPTION 'verify: regra de honrar p_ip apenas para service_role ausente';
  END IF;

  IF position('coalesce(p_ip' in v_def) > 0 THEN
    RAISE EXCEPTION 'verify: p_ip do cliente ainda entra no hash da assinatura';
  END IF;

  IF position('ip_address = v_ip' in v_def) = 0 THEN
    RAISE EXCEPTION 'verify: ip_address nao e gravado a partir do IP derivado';
  END IF;

  IF NOT has_function_privilege('anon', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'verify: anon perdeu EXECUTE — o portal publico /ciencia-medida/:token quebraria';
  END IF;
END $$;

SELECT 'ok';
