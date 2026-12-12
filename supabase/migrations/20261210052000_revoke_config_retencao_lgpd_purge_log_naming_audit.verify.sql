-- ok se PUBLIC/anon/authenticated não têm nenhum privilégio nas 3 tabelas.
SELECT CASE
  WHEN has_table_privilege('authenticated', 'public.config_retencao', 'SELECT')
    THEN 'FALHOU: authenticated ainda consegue SELECT em config_retencao'
  WHEN has_table_privilege('anon', 'public.config_retencao', 'SELECT')
    THEN 'FALHOU: anon ainda consegue SELECT em config_retencao'
  WHEN has_table_privilege('authenticated', 'public.lgpd_purge_log', 'SELECT')
    THEN 'FALHOU: authenticated ainda consegue SELECT em lgpd_purge_log'
  WHEN has_table_privilege('anon', 'public.lgpd_purge_log', 'SELECT')
    THEN 'FALHOU: anon ainda consegue SELECT em lgpd_purge_log'
  WHEN to_regclass('public.migration_naming_audit') IS NOT NULL
       AND has_table_privilege('authenticated', 'public.migration_naming_audit', 'SELECT')
    THEN 'FALHOU: authenticated ainda consegue SELECT em migration_naming_audit'
  WHEN to_regclass('public.migration_naming_audit') IS NOT NULL
       AND has_table_privilege('anon', 'public.migration_naming_audit', 'SELECT')
    THEN 'FALHOU: anon ainda consegue SELECT em migration_naming_audit'
  ELSE 'ok'
END;
