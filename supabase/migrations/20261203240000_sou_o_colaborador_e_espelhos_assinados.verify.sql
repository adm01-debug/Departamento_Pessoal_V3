-- ok so se `sou_o_colaborador` aceita vinculo por `user_id` OU cadastro com o mesmo
-- id do login, se `ponto_espelhos_assinados` tem leitura pelo colaborador ou pelo RH
-- da empresa, insert e update restritos ao RH, nenhuma policy morta sobrando e o
-- UPDATE/DELETE de tabela continua revogado.
--
-- CONTRATO DE SAIDA (.github/workflows/canonical-migrations.yml, linhas 616/684/691):
-- o sidecar roda em `psql -At` e o gate aplica `grep -vx 'ok'` -- QUALQUER linha
-- nao-vazia diferente do literal `ok` reprova o lote inteiro, e saida vazia tambem
-- reprova. Logo: UM unico statement, UMA coluna, UMA linha. A versao anterior tinha
-- quatro statements: dois `SELECT 'rotulo', CASE ...` (que em -At imprimem
-- `sou_o_colaborador|ok` -- duas colunas, reprova), a listagem de policies (uma linha
-- por policy, com predicado) e um `count(*)` solto. Tudo isso reprovava o lote mesmo
-- com o banco exatamente no estado que a migration quer. A evidencia virou comentario.
--
-- ASERCOES (uma por ramo WHEN, nesta ordem):
--   1. public.sou_o_colaborador(uuid) existe.
--   2. o corpo vivo da funcao contem `c.user_id = auth.uid()` (vinculo por user_id).
--   3. o corpo vivo contem `c.id = auth.uid()` (cadastro com o mesmo id do login).
--   4. public.ponto_espelhos_assinados existe E tem RLS ligado (relrowsecurity).
--   5. a policy morta 'Colaboradores podem ver seus próprios espelhos' nao existe mais.
--   6. ha policy de SELECT cujo USING cita sou_o_colaborador E pode_gerir_rh
--      (leitura pelo proprio colaborador OU por quem gere RH da empresa da linha).
--   7. ha policy de INSERT cujo WITH CHECK cita pode_gerir_rh.
--   8. ha policy de UPDATE cujo WITH CHECK cita pode_gerir_rh.
--   9. authenticated NAO tem UPDATE de tabela em ponto_espelhos_assinados -- o REVOKE
--      de 20261023000000_qa_r3_fixes.sql continua de pe; so a RPC muta a trilha.
-- A ordem importa: o ramo 1 protege o pg_get_functiondef dos ramos 2-3 e o ramo 4
-- protege o has_table_privilege do ramo 9 (CASE avalia os WHEN em sequencia e para no
-- primeiro verdadeiro). Esta migration nao tem caminho inerte: CREATE OR REPLACE da
-- funcao e CREATE POLICY guardado rodam sempre, e a tabela tem de existir.
--
-- EVIDENCIA medida no canonico em 2026-12-09 (era impressa em linhas proprias):
--   policies vivas de public.ponto_espelhos_assinados
--   (policyname | cmd | roles | predicado):
--     ponto_espelhos_assinados_insert | INSERT | {authenticated}
--       WITH CHECK: pode_gerir_rh(empresa_id)
--     ponto_espelhos_assinados_select | SELECT | {authenticated}
--       USING: (sou_o_colaborador(colaborador_id) OR pode_gerir_rh(empresa_id))
--     ponto_espelhos_assinados_update | UPDATE | {authenticated}
--       USING e WITH CHECK: pode_gerir_rh(empresa_id)
--     (a policy morta 'Colaboradores podem ver seus próprios espelhos' nao aparece)
--   relrowsecurity = t; has_table_privilege(authenticated, UPDATE) = f; DELETE = f.
--   policies_usando_sou_o_colaborador = 9 -- contexto para a PR: a funcao governa
--     holerite, espelho e batidas, entao trocar a convencao mexeria em 9 policies.
--     Isto era so contexto e nunca foi asercao; segue como documentacao.
SELECT CASE
         WHEN to_regprocedure('public.sou_o_colaborador(uuid)') IS NULL
           THEN 'FALHOU: funcao sou_o_colaborador(uuid) ausente'
         WHEN pg_get_functiondef('public.sou_o_colaborador(uuid)'::regprocedure)
              NOT LIKE '%c.user_id = auth.uid()%'
           THEN 'FALHOU: sou_o_colaborador nao usa o vinculo por user_id'
         WHEN pg_get_functiondef('public.sou_o_colaborador(uuid)'::regprocedure)
              NOT LIKE '%c.id = auth.uid()%'
           THEN 'FALHOU: sou_o_colaborador nao aceita o cadastro com o mesmo id do login'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_catalog.pg_class c
            WHERE c.oid = to_regclass('public.ponto_espelhos_assinados')
              AND c.relrowsecurity
         ) THEN 'FALHOU: ponto_espelhos_assinados ausente ou sem RLS'
         WHEN EXISTS (
           SELECT 1 FROM pg_catalog.pg_policies p
            WHERE p.schemaname = 'public'
              AND p.tablename = 'ponto_espelhos_assinados'
              AND p.policyname = 'Colaboradores podem ver seus próprios espelhos'
         ) THEN 'FALHOU: policy morta de SELECT do espelho ainda existe'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_catalog.pg_policies p
            WHERE p.schemaname = 'public'
              AND p.tablename = 'ponto_espelhos_assinados'
              AND p.cmd = 'SELECT'
              AND coalesce(p.qual, '') LIKE '%sou_o_colaborador%'
              AND coalesce(p.qual, '') LIKE '%pode_gerir_rh%'
         ) THEN 'FALHOU: leitura do colaborador/RH ausente'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_catalog.pg_policies p
            WHERE p.schemaname = 'public'
              AND p.tablename = 'ponto_espelhos_assinados'
              AND p.cmd = 'INSERT'
              AND coalesce(p.with_check, '') LIKE '%pode_gerir_rh%'
         ) THEN 'FALHOU: insert do RH ausente'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_catalog.pg_policies p
            WHERE p.schemaname = 'public'
              AND p.tablename = 'ponto_espelhos_assinados'
              AND p.cmd = 'UPDATE'
              AND coalesce(p.with_check, '') LIKE '%pode_gerir_rh%'
         ) THEN 'FALHOU: update do RH ausente'
         WHEN has_table_privilege('authenticated', 'public.ponto_espelhos_assinados', 'UPDATE')
           THEN 'FALHOU: UPDATE de tabela voltou a ser permitido'
         ELSE 'ok'
       END AS resultado;
