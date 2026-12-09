-- ok so se as oito tabelas sem policy estao sem SELECT/INSERT/UPDATE/DELETE para
-- `authenticated` e `anon`, e so as que existem em public sao consideradas (tabela
-- ausente conta como fechada, nao como falha).
--
-- CONTRATO DE SAIDA (.github/workflows/canonical-migrations.yml, linhas 616/684/691):
-- o sidecar roda em `psql -At` e o gate aplica `grep -vx 'ok'` -- QUALQUER linha
-- nao-vazia diferente do literal `ok` reprova o lote inteiro, e saida vazia tambem
-- reprova. Logo: UM unico statement, UMA coluna, UMA linha. A versao anterior tinha
-- tres statements e DOIS defeitos de contrato:
--   (a) o primeiro SELECT imprimia 8 linhas de 4 colunas
--       (`cnab_sequencias|t|f|f`, ...) -- cada uma reprovava o lote;
--   (b) o terceiro SELECT, no caso de `dp_audit_log` ausente, devolvia a string
--       `ok (tabela ausente)`, que NAO e o literal `ok` -- `grep -vx 'ok'` a pega e
--       reprova justamente no banco onde a migration foi inerte de proposito.
-- Agora o caso inerte devolve o literal `ok`, e a evidencia virou comentario.
--
-- ASERCOES (uma por ramo WHEN, nesta ordem):
--   1. ao menos uma das oito tabelas existe em public. Espelha o fail-closed do
--      primeiro bloco DO da migration ('Nenhuma das tabelas do REVOKE existe em
--      public'): se nenhuma existir, o alvo esta errado e nao ha nada a garantir.
--   2. nenhuma das tabelas EXISTENTES da lista tem SELECT/INSERT/UPDATE/DELETE para
--      `authenticated` (direto ou herdado de PUBLIC -- has_table_privilege ve os dois).
--   3. idem para `anon`.
--      (a versao anterior juntava 2 e 3 num unico OR; separados, a mensagem de falha
--       diz qual papel ficou aberto)
--   4. se public.dp_audit_log existe, nenhuma das suas particoes (por introspeccao de
--      pg_inherits, porque a lista cresce com o tempo) tem SELECT para authenticated
--      ou anon. Se a tabela NAO existe, a migration e inerte nesse ponto (o bloco DO
--      so faz RAISE NOTICE e RETURN) e o sidecar devolve `ok`.
--   Tabela da lista que nao existe conta como fechada -- `to_regclass` NULL e filtrado
--   antes do has_table_privilege, que de outro modo levantaria erro.
--
-- EVIDENCIA medida no canonico em 2026-12-09 (era impressa uma linha por tabela,
-- colunas relname | existe | authenticated_aberta | anon_aberta):
--   cnab_sequencias                | t | f | f
--   colaboradores_pin              | t | f | f
--   medidas_ciencia_tokens         | t | f | f
--   ninebox_permissoes_homologacao | t | f | f
--   pii_access_alerts              | t | f | f
--   report_dispatch_attempts       | t | f | f
--   training_image_requests        | t | f | f
--   training_image_settings        | t | f | f
--   as oito existem e as oito estao fechadas para os dois papeis.
--   public.dp_audit_log existe, com 9 particoes, nenhuma aberta a authenticated/anon.
-- EVIDENCIA PRESERVADA (o sidecar original tinha, ANTES do CASE, um SELECT de
-- listagem com as colunas relname / existe / authenticated_aberta / anon_aberta).
-- Esse SELECT reprovava o gate (4 colunas -> `a|b|c|d` sob psql -At, e 8 linhas),
-- entao saiu do SQL; a informacao que ele dava fica aqui, medida no canonico em
-- 09/12/2026 pelo mcp_query_sql:
--
--   relname                         existe  authenticated_aberta  anon_aberta
--   cnab_sequencias                 t       f                     f
--   colaboradores_pin               t       f                     f
--   medidas_ciencia_tokens          t       f                     f
--   ninebox_permissoes_homologacao  t       f                     f
--   pii_access_alerts               t       f                     f
--   report_dispatch_attempts        t       f                     f
--   training_image_requests         t       f                     f
--   training_image_settings         t       f                     f
--
-- As oito existem e nenhuma esta aberta: o estado que a migration 20261203250000
-- queria garantir. Por isso o primeiro ramo do CASE ("nenhuma das oito existe"),
-- que o sidecar original NAO tinha, e um guarda-fio inocuo hoje -- ele so
-- dispararia num banco onde a migration fosse integralmente inerte.
-- Saida conferida ao vivo em 09/12/2026: uma linha, uma coluna, `ok`.

WITH alvo(relname) AS (
  VALUES
    ('cnab_sequencias'),
    ('colaboradores_pin'),
    ('medidas_ciencia_tokens'),
    ('ninebox_permissoes_homologacao'),
    ('pii_access_alerts'),
    ('report_dispatch_attempts'),
    ('training_image_requests'),
    ('training_image_settings')
),
estado AS (
  SELECT a.relname,
         to_regclass(format('public.%I', a.relname)) AS tabela_oid
    FROM alvo a
)
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM estado WHERE tabela_oid IS NOT NULL)
           THEN 'FALHOU: nenhuma das oito tabelas sem policy existe em public'
         WHEN EXISTS (
           SELECT 1 FROM estado e
            WHERE e.tabela_oid IS NOT NULL
              AND (has_table_privilege('authenticated', e.tabela_oid, 'SELECT')
                OR has_table_privilege('authenticated', e.tabela_oid, 'INSERT')
                OR has_table_privilege('authenticated', e.tabela_oid, 'UPDATE')
                OR has_table_privilege('authenticated', e.tabela_oid, 'DELETE'))
         ) THEN 'FALHOU: tabela sem policy ainda com privilegio para authenticated'
         WHEN EXISTS (
           SELECT 1 FROM estado e
            WHERE e.tabela_oid IS NOT NULL
              AND (has_table_privilege('anon', e.tabela_oid, 'SELECT')
                OR has_table_privilege('anon', e.tabela_oid, 'INSERT')
                OR has_table_privilege('anon', e.tabela_oid, 'UPDATE')
                OR has_table_privilege('anon', e.tabela_oid, 'DELETE'))
         ) THEN 'FALHOU: tabela sem policy ainda com privilegio para anon'
         WHEN to_regclass('public.dp_audit_log') IS NOT NULL
          AND EXISTS (
           SELECT 1
             FROM pg_catalog.pg_inherits i
             JOIN pg_catalog.pg_class c ON c.oid = i.inhrelid
            WHERE i.inhparent = to_regclass('public.dp_audit_log')
              AND (has_table_privilege('authenticated', c.oid, 'SELECT')
                OR has_table_privilege('anon', c.oid, 'SELECT'))
         ) THEN 'FALHOU: particao de dp_audit_log aberta a authenticated/anon'
         ELSE 'ok'
       END AS resultado;
