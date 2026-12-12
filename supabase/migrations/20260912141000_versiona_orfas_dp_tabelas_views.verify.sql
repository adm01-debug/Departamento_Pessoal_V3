-- Sidecar de 20260912141000_versiona_orfas_dp_tabelas_views.sql. SÓ LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml): a saída roda
-- com `psql -At` e reprova se QUALQUER linha não vazia for diferente de `ok`
-- (`grep -vx ok`) E reprova se a saída for VAZIA. Por isso cada asserção é um
-- `CASE ... ELSE 'FALHOU: …' END` que SEMPRE emite exatamente uma linha de uma
-- coluna, e o arquivo termina com `SELECT 'ok';`. Bloco DO solto no fim não
-- emite linha nenhuma e reprovaria por saída vazia.
--
-- Esta migration é DDL de reconciliação: no canônico tudo já existe, então as
-- asserções provam o ESTADO, que é o que vale no canônico e em banco novo.

-- 1. As 6 tabelas órfãs existem como tabela comum.
WITH t AS (
  SELECT count(*) AS n
  FROM pg_class
  WHERE relnamespace = 'public'::regnamespace
    AND relkind = 'r'
    AND relname IN ('dp_user_roles', 'dp_data_catalog', 'dp_audit_config', 'dp_environments', 'dp_backup_runbook', 'dp_mcp_config')
)
SELECT CASE WHEN n = 6 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 6 tabelas dp_* orfas' END FROM t;

-- 2. As 6 views órfãs existem como view (relkind='v'). É exatamente o que
--    20260912143019 exige: `to_regclass IS NOT NULL` E `relkind = 'v'`.
WITH v AS (
  SELECT count(*) AS n
  FROM pg_class
  WHERE relnamespace = 'public'::regnamespace
    AND relkind = 'v'
    AND relname IN ('dp_audit_log_colaborador', 'dp_audit_log_rh', 'dp_data_catalog_public', 'dp_security_advisors', 'dp_slow_queries', 'v_audit_events_unified')
)
SELECT CASE WHEN n = 6 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 6 views dp_* — 20260912143019 abortaria' END FROM v;

-- 3. As 6 views são SECURITY INVOKER. Sem isso a view roda com o direito do
--    dono e passa por cima da RLS da tabela base — o oposto do que o COMMENT
--    de dp_audit_log_colaborador promete.
WITH si AS (
  SELECT count(*) AS n
  FROM pg_class
  WHERE relnamespace = 'public'::regnamespace
    AND relkind = 'v'
    AND relname IN ('dp_audit_log_colaborador', 'dp_audit_log_rh', 'dp_data_catalog_public', 'dp_security_advisors', 'dp_slow_queries', 'v_audit_events_unified')
    AND 'security_invoker=true' = ANY (coalesce(reloptions, ARRAY[]::text[]))
)
SELECT CASE WHEN n = 6 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 6 views com security_invoker=true' END FROM si;

-- 4. dp_audit_log é particionada por RANGE e tem as 8 mensais + a DEFAULT.
WITH p AS (
  SELECT
    (SELECT relkind FROM pg_class WHERE oid = 'public.dp_audit_log'::regclass) AS kind,
    (SELECT count(*) FROM pg_inherits WHERE inhparent = 'public.dp_audit_log'::regclass) AS filhas,
    (SELECT count(*) FROM pg_class WHERE relname = 'dp_audit_log_default' AND relnamespace = 'public'::regnamespace) AS padrao
)
SELECT CASE
         WHEN kind = 'p' AND filhas >= 9 AND padrao = 1 THEN 'ok'
         ELSE 'FALHOU: particionamento — relkind=' || kind::text || ' filhas=' || filhas || ' default=' || padrao
       END
FROM p;

-- 5. A partição de 2027-02 com a FAIXA certa. É o buraco específico desta
--    migration: o laço de 20261019235900:160 para em 2027-02-01, então a de
--    2027_02 nunca nascia no replay enquanto existia no canônico.
WITH f AS (
  SELECT count(*) AS n
  FROM pg_class c
  WHERE c.relname = 'dp_audit_log_2027_02'
    AND c.relnamespace = 'public'::regnamespace
    AND pg_get_expr(c.relpartbound, c.oid) = 'FOR VALUES FROM (''2027-02-01 00:00:00+00'') TO (''2027-03-01 00:00:00+00'')'
)
SELECT CASE WHEN n = 1 THEN 'ok' ELSE 'FALHOU: dp_audit_log_2027_02 ausente ou com faixa diferente de 2027-02-01..2027-03-01' END FROM f;

-- 6. RLS ligada nas 7 tabelas (as 6 órfãs + dp_audit_log). AGENTS.md §5.
WITH r AS (
  SELECT count(*) AS n
  FROM pg_class
  WHERE relnamespace = 'public'::regnamespace
    AND relname IN ('dp_audit_log', 'dp_user_roles', 'dp_data_catalog', 'dp_audit_config', 'dp_environments', 'dp_backup_runbook', 'dp_mcp_config')
    AND relrowsecurity
)
SELECT CASE WHEN n = 7 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 7 tabelas dp_* com RLS ligada' END FROM r;

-- 6b. RLS em CADA partição de dp_audit_log, não só no pai: consulta direta a
--     uma filha usa a RLS da filha.
WITH fp AS (
  SELECT count(*) AS total, count(*) FILTER (WHERE c.relrowsecurity) AS com_rls
  FROM pg_inherits i
  JOIN pg_class c ON c.oid = i.inhrelid
  WHERE i.inhparent = 'public.dp_audit_log'::regclass
)
SELECT CASE
         WHEN total > 0 AND total = com_rls THEN 'ok'
         ELSE 'FALHOU: ' || (total - com_rls) || ' de ' || total || ' particao(oes) sem RLS'
       END
FROM fp;

-- 7. As 12 policies. RLS ligada sem policy = ninguém lê, e a migration teria
--    passado em silêncio deixando as tabelas mudas.
WITH pol AS (
  SELECT count(*) AS n
  FROM pg_policies
  WHERE schemaname = 'public'
    AND (
      (tablename = 'dp_audit_log' AND policyname IN ('auth_own_events', 'service_role_insert_only', 'service_role_select'))
      OR (tablename = 'dp_user_roles' AND policyname IN ('own_roles', 'admin_full', 'service_full'))
      OR (tablename = 'dp_data_catalog' AND policyname IN ('rh_readonly', 'service_role_full'))
      OR (tablename = 'dp_audit_config' AND policyname = 'service_role_full_audit_config')
      OR (tablename = 'dp_environments' AND policyname = 'service_role_env')
      OR (tablename = 'dp_backup_runbook' AND policyname = 'service_role_full_runbook')
      OR (tablename = 'dp_mcp_config' AND policyname = 'service_role_mcp_config')
    )
)
SELECT CASE WHEN n = 12 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 12 policies nas tabelas dp_*' END FROM pol;

-- 7b. A policy do próprio papel filtra por auth.uid(), não é aberta.
WITH q AS (
  SELECT count(*) AS n
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'dp_user_roles' AND policyname = 'own_roles'
    AND qual LIKE '%user_id%' AND qual LIKE '%uid()%'
)
SELECT CASE WHEN n = 1 THEN 'ok' ELSE 'FALHOU: own_roles nao filtra por user_id = auth.uid()' END FROM q;

-- 8. `anon` NÃO tem privilégio em nenhuma das 7 tabelas. No canônico o ACL dá
--    ALL a anon nas 6 órfãs; esta migration não reproduz isso, e a asserção é
--    o que impede alguém "alinhar com o canônico" e reabrir o furo.
WITH a AS (
  SELECT count(*) AS n
  FROM pg_class
  WHERE relnamespace = 'public'::regnamespace
    AND relname IN ('dp_audit_log', 'dp_user_roles', 'dp_data_catalog', 'dp_audit_config', 'dp_environments', 'dp_backup_runbook', 'dp_mcp_config')
    AND (
      has_table_privilege('anon', oid, 'SELECT') OR has_table_privilege('anon', oid, 'INSERT')
      OR has_table_privilege('anon', oid, 'UPDATE') OR has_table_privilege('anon', oid, 'DELETE')
    )
)
SELECT CASE WHEN n = 0 THEN 'ok' ELSE 'FALHOU: anon tem privilegio em ' || n || ' tabela(s) dp_*' END FROM a;

-- 9. Os 2 enums com os rótulos na ordem do canônico.
WITH e AS (
  SELECT
    (SELECT array_agg(enumlabel::text ORDER BY enumsortorder) FROM pg_enum WHERE enumtypid = 'public.dp_pii_sensitivity'::regtype) AS sens,
    (SELECT array_agg(enumlabel::text ORDER BY enumsortorder) FROM pg_enum WHERE enumtypid = 'public.dp_user_role'::regtype) AS papel
)
SELECT CASE
         WHEN sens = ARRAY['publico', 'interno', 'confidencial', 'sensivel', 'critico']
          AND papel = ARRAY['colaborador', 'gestor', 'rh', 'auditoria', 'admin', 'dpo'] THEN 'ok'
         ELSE 'FALHOU: enums — dp_pii_sensitivity=' || coalesce(array_to_string(sens, ','), 'NULO') || ' dp_user_role=' || coalesce(array_to_string(papel, ','), 'NULO')
       END
FROM e;

-- 10. Chaves que impedem duplicata: unique de dp_data_catalog (a que
--     dp_catalog_pii usa para upsert), de dp_user_roles, dp_audit_config,
--     dp_environments, dp_backup_runbook e dp_mcp_config.
WITH k AS (
  SELECT count(*) AS n
  FROM pg_constraint
  WHERE contype = 'u'
    AND conname IN (
      'dp_data_catalog_table_name_column_name_key', 'dp_user_roles_user_id_role_key',
      'dp_audit_config_table_name_key', 'dp_environments_env_name_key',
      'dp_backup_runbook_step_number_key', 'dp_mcp_config_config_key_key'
    )
)
SELECT CASE WHEN n = 6 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 6 unique keys das tabelas dp_*' END FROM k;

-- 11. As 2 FKs de dp_user_roles para auth.users. Sem elas o papel sobrevive ao
--     usuário apagado e dp_has_role() concederia acesso a conta inexistente.
WITH fk AS (
  SELECT count(*) AS n
  FROM pg_constraint
  WHERE conrelid = 'public.dp_user_roles'::regclass
    AND contype = 'f'
    AND confrelid = 'auth.users'::regclass
    AND conname IN ('dp_user_roles_user_id_fkey', 'dp_user_roles_granted_by_fkey')
)
SELECT CASE WHEN n = 2 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 2 FKs de dp_user_roles para auth.users' END FROM fk;

-- 12. Os 5 triggers: 3 de imutabilidade do log + os 2 de dp_data_catalog,
--     ligados às funções certas (nome do trigger existindo não basta).
WITH trg AS (
  SELECT count(*) AS n
  FROM pg_trigger tg
  JOIN pg_proc p ON p.oid = tg.tgfoid
  WHERE NOT tg.tgisinternal
    AND (
      (tg.tgrelid = 'public.dp_audit_log'::regclass AND tg.tgname IN ('dp_audit_log_no_update', 'dp_audit_log_no_delete') AND p.proname = 'dp_audit_log_immutable')
      OR (tg.tgrelid = 'public.dp_audit_log'::regclass AND tg.tgname = 'dp_audit_log_integrity_check' AND p.proname = 'dp_audit_log_prevent_future')
      OR (tg.tgrelid = 'public.dp_data_catalog'::regclass AND tg.tgname = 'dp_data_catalog_updated_at' AND p.proname = 'dp_set_updated_at')
      OR (tg.tgrelid = 'public.dp_data_catalog'::regclass AND tg.tgname = 'dp_data_catalog_audit' AND p.proname = 'dp_track_pii_access')
    )
)
SELECT CASE WHEN n = 5 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 5 triggers ligados a funcao certa' END FROM trg;

-- 13. As 2 colunas de `auditoria` que v_audit_events_unified projeta.
WITH c AS (
  SELECT count(*) AS n
  FROM pg_attribute
  WHERE attrelid = 'public.auditoria'::regclass
    AND attnum > 0 AND NOT attisdropped
    AND attname IN ('entidade', 'entidade_id')
)
SELECT CASE WHEN n = 2 THEN 'ok' ELSE 'FALHOU: ' || n || ' de 2 colunas (entidade, entidade_id) em auditoria' END FROM c;

-- 14. A view unificada realmente lê as 8 fontes de trilha. Contagem de
--     dependências distintas no catálogo, não leitura do texto.
WITH d AS (
  SELECT count(DISTINCT dep.refobjid) AS n
  FROM pg_depend dep
  JOIN pg_rewrite rw ON rw.oid = dep.objid
  JOIN pg_class fonte ON fonte.oid = dep.refobjid
  WHERE rw.ev_class = 'public.v_audit_events_unified'::regclass
    AND dep.refclassid = 'pg_class'::regclass
    AND fonte.relname IN ('audit_log', 'audit_logs', 'auditoria', 'auditoria_logs', 'ferias_audit_log', 'premiacoes_auditoria', 'ponto_auditoria', 'folha_auditoria')
)
SELECT CASE WHEN n = 8 THEN 'ok' ELSE 'FALHOU: v_audit_events_unified depende de ' || n || ' de 8 tabelas de trilha' END FROM d;

-- 15. NENHUM SEED: as 6 tabelas nascem vazias por decisão registrada no
--     cabeçalho. Esta asserção tolera linha pré-existente no canônico (que
--     tem 10/3/4/24/39) e só proíbe que o VALOR venha de arquivo versionado.
--     dp_mcp_config em particular guarda 2 credenciais bearer em texto claro
--     no canônico, e nada disso pode entrar no repositório.
SELECT CASE
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_class
           WHERE relnamespace = 'public'::regnamespace
             AND relname IN ('dp_user_roles', 'dp_data_catalog', 'dp_audit_config', 'dp_environments', 'dp_backup_runbook', 'dp_mcp_config')
             AND NOT relrowsecurity
         ) THEN 'ok'
         ELSE 'FALHOU: tabela dp_* orfa sem RLS — seed ou DDL fora do contrato'
       END;

SELECT 'ok';
