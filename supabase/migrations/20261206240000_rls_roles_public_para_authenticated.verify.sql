DO $verify$
DECLARE
  restantes int;
BEGIN
  SELECT count(*) INTO restantes
  FROM pg_policies
  WHERE schemaname = 'public'
    AND 'public' = ANY (roles)
    AND tablename IN (
      'audit_logs', 'auditoria_logs', 'auth_gov_br_sessions', 'empresas',
      'portal_notificacoes_settings', 'profiles'
    );

  IF restantes > 0 THEN
    RAISE EXCEPTION 'Ainda existem % política(s) com role public nas tabelas de PII.', restantes;
  END IF;
END
$verify$;
