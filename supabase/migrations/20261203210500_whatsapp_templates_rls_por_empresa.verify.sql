-- ok so se public.whatsapp_templates tem RLS ligada e as policies esperadas,
-- todas restritas a authenticated, nenhuma com predicado que ignore empresa_id,
-- e a policy aberta antiga removida.
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM pg_class c
                    WHERE c.oid = to_regclass('public.whatsapp_templates')
                      AND c.relkind = 'r' AND c.relrowsecurity)
    THEN 'FALHOU: whatsapp_templates ausente ou sem RLS'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'public' AND tablename = 'whatsapp_templates'
                  AND policyname = 'Gestores veem templates WhatsApp')
    THEN 'FALHOU: policy aberta antiga ainda presente'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'whatsapp_templates') <> 4
    THEN 'FALHOU: whatsapp_templates deveria ter exatamente 4 policies'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'whatsapp_templates'
           AND roles = '{authenticated}') <> 4
    THEN 'FALHOU: policies deveriam ser exclusivas de authenticated'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'whatsapp_templates'
           AND coalesce(qual, with_check) LIKE '%empresa_id%') <> 4
    THEN 'FALHOU: policy sem predicado por empresa_id'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'whatsapp_templates'
           AND cmd = 'SELECT'
           AND coalesce(qual, '') LIKE '%get_user_empresas%') <> 1
    THEN 'FALHOU: leitura nao usa get_user_empresas(auth.uid())'
  WHEN (SELECT count(*) FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'whatsapp_templates'
           AND cmd IN ('INSERT','UPDATE','DELETE')
           AND coalesce(qual, with_check) LIKE '%pode_gerir_rh%') <> 3
    THEN 'FALHOU: escrita nao usa pode_gerir_rh(empresa_id)'
  WHEN EXISTS (SELECT 1 FROM pg_policies
                WHERE schemaname = 'public' AND tablename = 'whatsapp_templates'
                  AND cmd = 'INSERT' AND with_check IS NULL)
    THEN 'FALHOU: policy de INSERT sem WITH CHECK'
  ELSE 'ok'
END AS resultado;
