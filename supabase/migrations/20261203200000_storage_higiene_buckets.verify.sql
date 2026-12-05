-- ok somente se: nao ha bucket publico, os onze buckets alvo tem limite e MIME,
-- os tres criados a mao existem e nenhuma policy de `assinaturas` e publica.
SELECT CASE
  WHEN EXISTS (SELECT 1 FROM storage.buckets WHERE public)
    THEN 'FALHOU: ainda ha bucket publico'
  WHEN (SELECT count(*) FROM storage.buckets
         WHERE id IN ('medidas-disciplinares', 'medidas-contestacoes', 'contratos-trabalho')) <> 3
    THEN 'FALHOU: bucket criado a mao ainda nao existe em migration'
  WHEN EXISTS (SELECT 1 FROM storage.buckets
                WHERE id IN ('documentos', 'contratacao', 'assinaturas', 'ponto-biometria',
                             'recrutamento-curriculos', 'afastamentos', 'documentos-admissao',
                             'avatars', 'medidas-disciplinares', 'medidas-contestacoes',
                             'contratos-trabalho')
                  AND (file_size_limit IS NULL OR allowed_mime_types IS NULL))
    THEN 'FALHOU: bucket alvo sem file_size_limit ou allowed_mime_types'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND (coalesce(qual, '') LIKE '%''assinaturas''%'
                       OR coalesce(with_check, '') LIKE '%''assinaturas''%')
                  AND (cmd = 'ALL' OR roles::text LIKE '%anon%'))
    THEN 'FALHOU: policy publica remanescente em assinaturas'
  WHEN NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'avatars' AND public = false)
    THEN 'FALHOU: avatars continua publico'
  ELSE 'ok'
END AS resultado;
