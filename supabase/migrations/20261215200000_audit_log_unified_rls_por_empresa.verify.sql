-- Sidecar de 20261215200000_audit_log_unified_rls_por_empresa.sql
-- So leitura: devolve uma linha 'ok' quando o estado esta certo e zero linhas
-- quando esta errado (contrato do canonical-migrations.yml).
--
-- Prova: as duas policies antigas sem escopo sumiram; as duas novas existem
-- para authenticated, em SELECT, exigindo is_admin E filtrando empresa_id;
-- nenhuma policy de auditoria visivel a authenticated ficou sem filtro.
SELECT 'ok'
WHERE NOT EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public'
    AND (
      (tablename = 'audit_log_unified' AND policyname = 'Admins can view unified audit log')
      OR (tablename = 'audit_log_unified_archive' AND policyname = 'Admins podem ler audit archive')
    )
)
AND EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'audit_log_unified'
    AND policyname = 'audit_log_unified_admin_da_empresa'
    AND cmd = 'SELECT' AND 'authenticated' = ANY (roles)
    AND COALESCE(qual, '') LIKE '%is_admin%'
    AND COALESCE(qual, '') LIKE '%empresa_id%'
)
AND EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'audit_log_unified_archive'
    AND policyname = 'audit_log_unified_archive_admin_da_empresa'
    AND cmd = 'SELECT' AND 'authenticated' = ANY (roles)
    AND COALESCE(qual, '') LIKE '%is_admin%'
    AND COALESCE(qual, '') LIKE '%empresa_id%'
)
AND NOT EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN ('audit_log_unified', 'audit_log_unified_archive')
    AND 'authenticated' = ANY (roles)
    AND cmd IN ('SELECT', 'ALL')
    AND COALESCE(qual, '') NOT LIKE '%empresa_id%'
    AND btrim(COALESCE(qual, '')) <> 'true'
);