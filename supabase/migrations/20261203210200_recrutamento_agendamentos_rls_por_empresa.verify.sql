-- ok so se public.recrutamento_agendamentos tem RLS ligada e as policies esperadas,
-- todas restritas a authenticated, nenhuma com predicado que ignore empresa_id,
-- e a policy aberta antiga removida.
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM pg_class c
                    WHERE c.oid = to_regclass('public.recrutamento_agendamentos')
                      AND c.relkind = 'r' AND c.relrowsecurity)
    THEN 'FALHOU: recrutamento_agendamentos ausente ou sem RLS'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'public' AND tablename = 'recrutamento_agendamentos'
                  AND policyname = 'Gestores veem seus agendamentos')
    THEN 'FALHOU: policy aberta antiga ainda presente'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'recrutamento_agendamentos') <> 4
    THEN 'FALHOU: recrutamento_agendamentos deveria ter exatamente 4 policies'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'recrutamento_agendamentos'
           AND roles = '{authenticated}') <> 4
    THEN 'FALHOU: policies deveriam ser exclusivas de authenticated'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'recrutamento_agendamentos'
           AND coalesce(qual, with_check) LIKE '%empresa_id%') <> 4
    THEN 'FALHOU: policy sem predicado por empresa_id'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'recrutamento_agendamentos'
           AND cmd = 'SELECT'
           AND coalesce(qual, '') LIKE '%get_user_empresas%') <> 1
    THEN 'FALHOU: leitura nao usa get_user_empresas(auth.uid())'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'recrutamento_agendamentos'
           AND cmd IN ('INSERT','UPDATE','DELETE')
           AND coalesce(qual, with_check) LIKE '%pode_gerir_rh%') <> 3
    THEN 'FALHOU: escrita nao usa pode_gerir_rh(empresa_id)'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'public' AND tablename = 'recrutamento_agendamentos'
                  AND cmd = 'INSERT' AND with_check IS NULL)
    THEN 'FALHOU: policy de INSERT sem WITH CHECK'
  ELSE 'ok'
END AS resultado;
