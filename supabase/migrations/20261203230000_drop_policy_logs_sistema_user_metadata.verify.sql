-- ok so se a policy aberta sumiu, `admin_select_logs` e `authenticated_insert_logs`
-- continuam vivas, esta ultima sem aceitar tenant nulo, e nenhuma policy de `logs_sistema` decide por metadado editavel
-- pelo usuario.
SELECT 'logs_sistema' AS checagem,
       string_agg(policyname, ', ' ORDER BY policyname) AS policies_vivas,
       CASE
         WHEN bool_or(policyname = 'Admins can see all logs') THEN 'FALHOU: policy aberta ainda existe'
         WHEN NOT bool_or(policyname = 'admin_select_logs') THEN 'FALHOU: admin_select_logs ausente'
         WHEN NOT bool_or(policyname = 'authenticated_insert_logs') THEN 'FALHOU: authenticated_insert_logs ausente'
         WHEN bool_or(policyname = 'authenticated_insert_logs'
                       AND coalesce(with_check, '') ILIKE '%is null%')
           THEN 'FALHOU: authenticated_insert_logs ainda aceita empresa_id IS NULL'
         WHEN bool_or(coalesce(qual, '') ILIKE '%raw_user_meta_data%'
                       OR coalesce(with_check, '') ILIKE '%raw_user_meta_data%')
           THEN 'FALHOU: ainda ha policy decidindo por metadado editavel'
         ELSE 'ok'
       END AS resultado
FROM pg_catalog.pg_policies
WHERE schemaname = 'public' AND tablename = 'logs_sistema';

-- Varredura geral (aviso, nao bloqueia esta etapa): o mesmo defeito em OUTRA tabela
-- precisa de etapa propria. Zero linhas = nenhum outro lugar do banco decide por
-- metadado editavel.
SELECT tablename, policyname, cmd
FROM pg_catalog.pg_policies
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
  AND tablename <> 'logs_sistema'
  AND (coalesce(qual, '') ILIKE '%raw_user_meta_data%'
       OR coalesce(with_check, '') ILIKE '%raw_user_meta_data%')
ORDER BY 1, 2;