-- ok so se `sou_o_colaborador` aceita vinculo por `user_id` OU cadastro com o mesmo
-- id do login, se `ponto_espelhos_assinados` tem leitura pelo colaborador ou pelo RH
-- da empresa, insert e update restritos ao RH, nenhuma policy morta sobrando e o
-- UPDATE/DELETE de tabela continua revogado.
SELECT 'sou_o_colaborador' AS checagem,
       CASE
         WHEN to_regprocedure('public.sou_o_colaborador(uuid)') IS NULL
           THEN 'FALHOU: funcao ausente'
         WHEN pg_get_functiondef('public.sou_o_colaborador(uuid)'::regprocedure) NOT LIKE '%c.user_id = auth.uid()%'
           THEN 'FALHOU: nao usa o vinculo por user_id'
         WHEN pg_get_functiondef('public.sou_o_colaborador(uuid)'::regprocedure) NOT LIKE '%c.id = auth.uid()%'
           THEN 'FALHOU: nao aceita o cadastro com o mesmo id do login'
         ELSE 'ok'
       END AS resultado;

SELECT policyname, cmd, roles::text, left(coalesce(qual, with_check), 90) AS predicado
FROM pg_catalog.pg_policies
WHERE schemaname = 'public' AND tablename = 'ponto_espelhos_assinados'
ORDER BY policyname;

SELECT 'ponto_espelhos_assinados' AS checagem,
       CASE
         WHEN NOT EXISTS (SELECT 1 FROM pg_class c
                           WHERE c.oid = to_regclass('public.ponto_espelhos_assinados')
                             AND c.relrowsecurity)
           THEN 'FALHOU: tabela ausente ou sem RLS'
         WHEN EXISTS (SELECT 1 FROM pg_policies p
                       WHERE p.schemaname = 'public' AND p.tablename = 'ponto_espelhos_assinados'
                         AND p.policyname = 'Colaboradores podem ver seus próprios espelhos')
           THEN 'FALHOU: policy morta ainda existe'
         WHEN NOT EXISTS (SELECT 1 FROM pg_policies p
                           WHERE p.schemaname = 'public' AND p.tablename = 'ponto_espelhos_assinados'
                             AND p.cmd = 'SELECT'
                             AND coalesce(p.qual, '') LIKE '%sou_o_colaborador%'
                             AND coalesce(p.qual, '') LIKE '%pode_gerir_rh%')
           THEN 'FALHOU: leitura do colaborador/RH ausente'
         WHEN NOT EXISTS (SELECT 1 FROM pg_policies p
                           WHERE p.schemaname = 'public' AND p.tablename = 'ponto_espelhos_assinados'
                             AND p.cmd = 'INSERT' AND p.with_check LIKE '%pode_gerir_rh%')
           THEN 'FALHOU: insert do RH ausente'
         WHEN NOT EXISTS (SELECT 1 FROM pg_policies p
                           WHERE p.schemaname = 'public' AND p.tablename = 'ponto_espelhos_assinados'
                             AND p.cmd = 'UPDATE' AND p.with_check LIKE '%pode_gerir_rh%')
           THEN 'FALHOU: update do RH ausente'
         WHEN has_table_privilege('authenticated', 'public.ponto_espelhos_assinados', 'UPDATE')
           THEN 'FALHOU: UPDATE de tabela voltou a ser permitido'
         ELSE 'ok'
       END AS resultado;

-- Quantas policies de outros objetos dependem de `sou_o_colaborador` (contexto para a
-- PR: a funcao governa holerite, espelho e batidas).
SELECT count(*) AS policies_usando_sou_o_colaborador
FROM pg_catalog.pg_policies
WHERE schemaname = 'public'
  AND (coalesce(qual, '') LIKE '%sou_o_colaborador%'
       OR coalesce(with_check, '') LIKE '%sou_o_colaborador%');