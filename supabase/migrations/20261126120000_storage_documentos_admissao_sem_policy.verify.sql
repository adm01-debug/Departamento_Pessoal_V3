-- Sidecar de verificacao da 20261126120000.
-- Roda no fim da transacao do apply/verify, com o mesmo role admin.
--
-- EX-66 (09/12/2026): a afirmacao passou de "nenhuma policy com o prefixo
-- pol_admissao_docs_" para "NENHUMA policy cita o cofre". O prefixo deixava
-- passar as seis policies legadas que o proprio repositorio cria antes da
-- 20261117193000 (entre elas `admissao_docs_insert_public`, TO public) e que
-- a migration agora derruba. O canonico tem zero dessas policies, medido ao
-- vivo, entao a assercao mais forte passa nos dois estados.
SELECT CASE
  WHEN EXISTS (
    SELECT 1
      FROM pg_catalog.pg_policies
     WHERE pg_catalog.pg_policies.schemaname = 'storage'
       AND pg_catalog.pg_policies.tablename = 'objects'
       AND (pg_catalog.pg_policies.policyname LIKE 'pol_admissao_docs_%'
            OR coalesce(pg_catalog.pg_policies.qual, '')
               || coalesce(pg_catalog.pg_policies.with_check, '')
               LIKE '%documentos-admissao%')
  ) THEN 'FALHOU: documentos-admissao ainda tem policy em storage.objects: '
         || (SELECT string_agg(p2.policyname, ', ' ORDER BY p2.policyname)
               FROM pg_catalog.pg_policies p2
              WHERE p2.schemaname = 'storage' AND p2.tablename = 'objects'
                AND (p2.policyname LIKE 'pol_admissao_docs_%'
                     OR coalesce(p2.qual, '') || coalesce(p2.with_check, '')
                        LIKE '%documentos-admissao%'))
  WHEN NOT (
    SELECT c.relrowsecurity
      FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'storage' AND c.relname = 'objects'
  ) THEN 'FALHOU: RLS desligada em storage.objects'
  ELSE 'ok'
END;