-- Sidecar da 20261206050000_admin_list_pii_access.sql: reprova se a funcao nao
-- existir, nao for SECURITY DEFINER, estiver sem search_path fixo, ou se anon
-- puder executa-la.
DO $$
DECLARE
  v_oid oid;
  v_secdef boolean;
  v_config text[];
BEGIN
  SELECT p.oid, p.prosecdef, p.proconfig
    INTO v_oid, v_secdef, v_config
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'admin_list_pii_access'
    AND pg_get_function_identity_arguments(p.oid) =
        '_empresa_id uuid, _de timestamp with time zone, _ate timestamp with time zone, _acao text, _tabela text, _user_id uuid, _limite integer';

  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'verify: funcao admin_list_pii_access ausente';
  END IF;

  IF NOT v_secdef THEN
    RAISE EXCEPTION 'verify: admin_list_pii_access deveria ser SECURITY DEFINER';
  END IF;

  IF v_config IS NULL OR NOT EXISTS (
    SELECT 1 FROM unnest(v_config) AS c WHERE c LIKE 'search\_path=%'
  ) THEN
    RAISE EXCEPTION 'verify: admin_list_pii_access sem search_path fixo';
  END IF;

  IF NOT has_function_privilege('authenticated', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'verify: authenticated sem EXECUTE em admin_list_pii_access';
  END IF;

  IF has_function_privilege('anon', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'verify: anon nao deveria executar admin_list_pii_access';
  END IF;
END $$;
