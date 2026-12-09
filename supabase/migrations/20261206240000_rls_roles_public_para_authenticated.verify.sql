-- Verificação: nenhuma das tabelas de PII pode continuar com política
-- atribuída à role `public` (que inclui `anon`).
DO $verify$
DECLARE
  restantes int;
  exigidas int;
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

  -- Nada foi perdido: as 12 políticas continuam existindo, só com outra role.
  SELECT count(*) INTO exigidas
  FROM pg_policies
  WHERE schemaname = 'public'
    AND 'authenticated' = ANY (roles)
    AND tablename IN (
      'audit_logs', 'auditoria_logs', 'auth_gov_br_sessions', 'empresas',
      'portal_notificacoes_settings', 'profiles'
    );

  IF exigidas < 12 THEN
    RAISE EXCEPTION 'Esperadas ao menos 12 políticas para authenticated nessas tabelas; encontradas %.', exigidas;
  END IF;
END
$verify$;
