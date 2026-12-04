-- ok somente se nenhuma policy de `contratacao` / `recrutamento-curriculos`
-- usa cmd = 'ALL', todas citam storage_path_empresa_id e as antigas sumiram.
SELECT CASE
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND policyname IN ('Auth users upload contratacao',
                                     'RH e gestores podem ver curriculos',
                                     'Auth users upload recrutamento-curriculos'))
    THEN 'FALHOU: policy antiga sem escopo ainda presente em contratacao/recrutamento-curriculos'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND (coalesce(qual, '') LIKE '%''contratacao''%'
                       OR coalesce(with_check, '') LIKE '%''contratacao''%'
                       OR coalesce(qual, '') LIKE '%''recrutamento-curriculos''%'
                       OR coalesce(with_check, '') LIKE '%''recrutamento-curriculos''%')
                  AND cmd = 'ALL')
    THEN 'FALHOU: policy FOR ALL em contratacao/recrutamento-curriculos'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND (coalesce(qual, '') LIKE '%''contratacao''%'
                       OR coalesce(with_check, '') LIKE '%''contratacao''%'
                       OR coalesce(qual, '') LIKE '%''recrutamento-curriculos''%'
                       OR coalesce(with_check, '') LIKE '%''recrutamento-curriculos''%')
                  AND coalesce(qual, with_check) NOT LIKE '%storage_path_empresa_id%')
    THEN 'FALHOU: policy de contratacao/recrutamento-curriculos sem escopo de empresa'
  ELSE 'ok'
END AS resultado;
