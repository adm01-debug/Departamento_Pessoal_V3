-- ok so se a brecha "OR empresa_id IS NULL" sumiu do WITH CHECK e a policy
-- continua exigindo isolamento por tenant.
SELECT 'logs_sistema' AS checagem,
       CASE
         WHEN NOT bool_or(policyname = 'authenticated_insert_logs')
           THEN 'FALHOU: authenticated_insert_logs ausente'
         WHEN bool_or(policyname = 'authenticated_insert_logs'
                       AND coalesce(with_check, '') ILIKE '%empresa_id is null%')
           THEN 'FALHOU: escape de tenant null ainda presente'
         ELSE 'ok'
       END AS resultado
FROM pg_catalog.pg_policies
WHERE schemaname = 'public' AND tablename = 'logs_sistema';
