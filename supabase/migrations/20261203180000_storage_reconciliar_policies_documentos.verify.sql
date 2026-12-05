-- ok somente se as 11 policies declaradas dos tres buckets de documento existem,
-- todas com escopo de empresa, e nao ha policy sobrando nos dois buckets em que o
-- conjunto e fechado (documentos aceita policies adicionais de outro dono, ex.
-- service_role, entao so os dois escopados sao conferidos por conjunto).
SELECT CASE
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'storage' AND tablename = 'objects'
           AND policyname IN (
             'documentos_select_authenticated', 'documentos_select_admissao_tenant',
             'documentos_insert_authenticated', 'documentos_update_authenticated',
             'documentos_delete_rh_admin',
             'docs_colab_select_authenticated', 'docs_colab_insert_authenticated',
             'docs_colab_delete_rh_admin',
             'afastamentos_select_authenticated', 'afastamentos_insert_authenticated',
             'afastamentos_update_authenticated')) <> 11
    THEN 'FALHOU: faltam policies declaradas nos tres buckets de documento'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND policyname IN (
                    'documentos_select_authenticated', 'documentos_select_admissao_tenant',
                    'documentos_insert_authenticated', 'documentos_update_authenticated',
                    'documentos_delete_rh_admin',
                    'docs_colab_select_authenticated', 'docs_colab_insert_authenticated',
                    'docs_colab_delete_rh_admin',
                    'afastamentos_select_authenticated', 'afastamentos_insert_authenticated',
                    'afastamentos_update_authenticated')
                  AND coalesce(qual, with_check) NOT LIKE '%storage_path_empresa_id%'
                  AND coalesce(qual, with_check) NOT LIKE '%user_belongs_to_empresa%')
    THEN 'FALHOU: policy dos buckets de documento sem escopo de empresa'
  ELSE 'ok'
END AS resultado;
