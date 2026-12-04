-- ok somente se todas as policies de ponto-biometria citam escopo de empresa,
-- as tres antigas sumiram e o INSERT e o SELECT do gestor existem.
SELECT CASE
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND policyname IN ('Colab upload fotos ponto',
                                     'Colab ver próprias fotos ponto',
                                     'Gestores ver fotos ponto empresa'))
    THEN 'FALHOU: policy antiga de ponto-biometria ainda presente'
  WHEN NOT EXISTS (SELECT 1 FROM pg_policies
                    WHERE schemaname = 'storage' AND tablename = 'objects'
                      AND policyname = 'ponto_biometria_insert_empresa'
                      AND coalesce(with_check, '') LIKE '%storage_path_empresa_id%')
    THEN 'FALHOU: INSERT de ponto-biometria sem escopo de empresa'
  WHEN NOT EXISTS (SELECT 1 FROM pg_policies
                    WHERE schemaname = 'storage' AND tablename = 'objects'
                      AND policyname = 'ponto_biometria_select_proprio_ou_empresa'
                      AND coalesce(qual, '') LIKE '%pode_gerir_rh%')
    THEN 'FALHOU: SELECT de ponto-biometria sem pode_gerir_rh'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND (coalesce(qual, '') LIKE '%''ponto-biometria''%'
                       OR coalesce(with_check, '') LIKE '%''ponto-biometria''%')
                  AND coalesce(qual, with_check) NOT LIKE '%storage_path_empresa_id%')
    THEN 'FALHOU: policy de ponto-biometria sem escopo de empresa'
  ELSE 'ok'
END AS resultado;
