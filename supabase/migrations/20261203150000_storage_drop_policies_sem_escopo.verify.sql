-- ok somente se os buckets `documentos-colaboradores` e `afastamentos` nao tem
-- NENHUMA policy viva com predicado que ignore o escopo por empresa.
-- As duas policies antigas (`Auth users view documentos-colaboradores`,
-- `Autenticados podem ver arquivos de afastamento`) tem que estar ausentes e
-- cada policy restante dos dois buckets precisa citar
-- storage_path_empresa_id ou user_belongs_to_empresa.
SELECT CASE
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND policyname IN ('Auth users view documentos-colaboradores',
                                     'Autenticados podem ver arquivos de afastamento'))
    THEN 'FALHOU: policy antiga sem escopo ainda presente em storage.objects'
  WHEN NOT EXISTS (SELECT 1 FROM pg_policies
                    WHERE schemaname = 'storage' AND tablename = 'objects'
                      AND (coalesce(qual, '') LIKE '%''documentos-colaboradores''%'
                           OR coalesce(with_check, '') LIKE '%''documentos-colaboradores''%'
                           OR coalesce(qual, '') LIKE '%''afastamentos''%'
                           OR coalesce(with_check, '') LIKE '%''afastamentos''%'))
    THEN 'FALHOU: nenhuma policy de documentos-colaboradores/afastamentos encontrada'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'storage' AND tablename = 'objects'
                  AND (coalesce(qual, '') LIKE '%''documentos-colaboradores''%'
                       OR coalesce(with_check, '') LIKE '%''documentos-colaboradores''%'
                       OR coalesce(qual, '') LIKE '%''afastamentos''%'
                       OR coalesce(with_check, '') LIKE '%''afastamentos''%')
                  AND coalesce(qual, with_check) NOT LIKE '%storage_path_empresa_id%'
                  AND coalesce(qual, with_check) NOT LIKE '%user_belongs_to_empresa%')
    THEN 'FALHOU: policy de documentos-colaboradores/afastamentos sem escopo de empresa'
  ELSE 'ok'
END AS resultado;
