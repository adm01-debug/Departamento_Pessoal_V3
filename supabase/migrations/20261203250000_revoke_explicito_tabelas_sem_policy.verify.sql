-- ok so se as oito tabelas sem policy estao sem SELECT/INSERT/UPDATE/DELETE para
-- `authenticated` e `anon`, e so as que existem em public sao consideradas (tabela
-- ausente conta como fechada, nao como falha).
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
         c.oid AS tabela_oid,
         CASE WHEN c.oid IS NULL THEN false
              ELSE has_table_privilege('authenticated', c.oid, 'SELECT')
                OR has_table_privilege('authenticated', c.oid, 'INSERT')
                OR has_table_privilege('authenticated', c.oid, 'UPDATE')
                OR has_table_privilege('authenticated', c.oid, 'DELETE')
         END AS authenticated_aberta,
         CASE WHEN c.oid IS NULL THEN false
              ELSE has_table_privilege('anon', c.oid, 'SELECT')
                OR has_table_privilege('anon', c.oid, 'INSERT')
                OR has_table_privilege('anon', c.oid, 'UPDATE')
                OR has_table_privilege('anon', c.oid, 'DELETE')
         END AS anon_aberta
    FROM alvo a
    LEFT JOIN pg_class c ON c.oid = to_regclass(format('public.%I', a.relname))
)
SELECT relname, tabela_oid IS NOT NULL AS existe, authenticated_aberta, anon_aberta
  FROM estado
 ORDER BY relname;

SELECT 'tabelas_sem_policy' AS checagem,
       CASE
         WHEN EXISTS (
           SELECT 1
             FROM (VALUES ('cnab_sequencias'),('colaboradores_pin'),('medidas_ciencia_tokens'),
                          ('ninebox_permissoes_homologacao'),('pii_access_alerts'),
                          ('report_dispatch_attempts'),('training_image_requests'),
                          ('training_image_settings')) AS a(relname)
             CROSS JOIN LATERAL (SELECT to_regclass(format('public.%I', a.relname)) AS oid) r
            WHERE r.oid IS NOT NULL
              AND (has_table_privilege('authenticated', r.oid, 'SELECT')
                   OR has_table_privilege('authenticated', r.oid, 'INSERT')
                   OR has_table_privilege('authenticated', r.oid, 'UPDATE')
                   OR has_table_privilege('authenticated', r.oid, 'DELETE')
                   OR has_table_privilege('anon', r.oid, 'SELECT')
                   OR has_table_privilege('anon', r.oid, 'INSERT')
                   OR has_table_privilege('anon', r.oid, 'UPDATE')
                   OR has_table_privilege('anon', r.oid, 'DELETE'))
         )
           THEN 'FALHOU: tabela sem policy ainda com privilegio de PUBLIC/anon/authenticated'
         ELSE 'ok'       END AS resultado;

-- Particoes de dp_audit_log (se a tabela existir): o REVOKE tambem tem de valer nelas.
SELECT 'particoes_dp_audit_log' AS checagem,
       CASE
         WHEN to_regclass('public.dp_audit_log') IS NULL THEN 'ok (tabela ausente)'
         WHEN EXISTS (
           SELECT 1
             FROM pg_inherits i
             JOIN pg_class c ON c.oid = i.inhrelid
            WHERE i.inhparent = to_regclass('public.dp_audit_log')
              AND (has_table_privilege('authenticated', c.oid, 'SELECT')
                   OR has_table_privilege('anon', c.oid, 'SELECT'))
         ) THEN 'FALHOU: particao de dp_audit_log aberta a authenticated/anon'
         ELSE 'ok'
       END AS resultado;