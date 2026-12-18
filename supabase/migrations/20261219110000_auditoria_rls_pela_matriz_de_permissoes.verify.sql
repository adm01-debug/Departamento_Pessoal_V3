DO $verify$
DECLARE
  v_falta text;
BEGIN
  SELECT string_agg(t.tablename || ':' || t.policyname, ', ') INTO v_falta
  FROM pg_policies t
  WHERE t.schemaname = 'public'
    AND t.tablename IN ('audit_log_unified', 'audit_log_unified_archive')
    AND t.cmd = 'SELECT'
    AND t.policyname LIKE '%quem_tem_auditoria_read';
  IF v_falta IS NULL OR v_falta NOT LIKE '%audit_log_unified:%'
     OR v_falta NOT LIKE '%audit_log_unified_archive:%' THEN
    RAISE EXCEPTION 'policy da matriz de permissoes ausente nas tabelas de auditoria (achado: %)', coalesce(v_falta, 'nenhuma');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'tem_permissao'
  ) THEN
    RAISE EXCEPTION 'funcao public.tem_permissao nao existe apos a migration';
  END IF;
END
$verify$;
