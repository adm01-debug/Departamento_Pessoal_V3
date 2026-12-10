-- ok se nenhuma das 7 funções órfãs existe mais em public.
SELECT CASE
  WHEN EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'public' AND p.proname = 'cleanup_expired_login_attempts')
    THEN 'FALHOU: cleanup_expired_login_attempts ainda existe'
  WHEN EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'public' AND p.proname = 'cleanup_old_login_attempts')
    THEN 'FALHOU: cleanup_old_login_attempts ainda existe'
  WHEN EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'public' AND p.proname = 'cleanup_expired_rate_limit_logs')
    THEN 'FALHOU: cleanup_expired_rate_limit_logs ainda existe'
  WHEN EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'public' AND p.proname = '_classify_migration_name')
    THEN 'FALHOU: _classify_migration_name ainda existe'
  WHEN EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'public' AND p.proname = 'documento_listar')
    THEN 'FALHOU: documento_listar ainda existe'
  WHEN EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'public' AND p.proname = 'documento_registrar')
    THEN 'FALHOU: documento_registrar ainda existe'
  WHEN EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname = 'public' AND p.proname = 'reset_account_lockout')
    THEN 'FALHOU: reset_account_lockout ainda existe'
  ELSE 'ok'
END;
