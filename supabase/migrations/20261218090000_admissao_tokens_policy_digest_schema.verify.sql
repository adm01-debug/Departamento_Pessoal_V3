-- ok so se a policy chama extensions.digest (qualificado) e nao digest() cru.
SELECT 'admissao_tokens' AS checagem,
       CASE
         WHEN NOT bool_or(policyname = 'anon_select_own_token_via_header')
           THEN 'FALHOU: anon_select_own_token_via_header ausente'
         WHEN bool_or(policyname = 'anon_select_own_token_via_header'
                       AND coalesce(qual, '') ~* 'extensions\.digest')
           THEN 'ok'
         ELSE 'FALHOU: digest() ainda sem schema qualificado'
       END AS resultado
FROM pg_catalog.pg_policies
WHERE schemaname = 'public' AND tablename = 'admissao_tokens';
