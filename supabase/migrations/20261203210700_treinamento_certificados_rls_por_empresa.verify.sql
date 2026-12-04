-- ok so se public.treinamento_certificados tem RLS ligada e as policies esperadas,
-- todas restritas a authenticated, nenhuma com predicado que ignore empresa_id,
-- e a policy aberta antiga removida.
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM pg_class c
                    WHERE c.oid = to_regclass('public.treinamento_certificados')
                      AND c.relkind = 'r' AND c.relrowsecurity)
    THEN 'FALHOU: treinamento_certificados ausente ou sem RLS'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'public' AND tablename = 'treinamento_certificados'
                  AND policyname = 'RH e Gestores veem todos os certificados')
    THEN 'FALHOU: policy aberta antiga ainda presente'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'treinamento_certificados') <> 5
    THEN 'FALHOU: treinamento_certificados deveria ter exatamente 5 policies'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'treinamento_certificados'
           AND roles = '{authenticated}') <> 5
    THEN 'FALHOU: policies deveriam ser exclusivas de authenticated'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'treinamento_certificados'
           AND coalesce(qual, with_check) LIKE '%empresa_id%') <> 5
    THEN 'FALHOU: policy sem predicado por empresa_id'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'treinamento_certificados'
           AND cmd = 'SELECT'
           AND coalesce(qual, '') LIKE '%get_user_empresas%') <> 1
    THEN 'FALHOU: leitura nao usa get_user_empresas(auth.uid())'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'treinamento_certificados'
           AND cmd IN ('INSERT','UPDATE','DELETE')
           AND coalesce(qual, with_check) LIKE '%pode_gerir_rh%') <> 3
    THEN 'FALHOU: escrita nao usa pode_gerir_rh(empresa_id)'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'public' AND tablename = 'treinamento_certificados'
                  AND cmd = 'INSERT' AND with_check IS NULL)
    THEN 'FALHOU: policy de INSERT sem WITH CHECK'
  WHEN NOT EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'public' AND tablename = 'treinamento_certificados'
                  AND policyname = 'Colaboradores veem seus próprios certificados')
    THEN 'FALHOU: a leitura do proprio colaborador foi derrubada'
  ELSE 'ok'
END AS resultado;
