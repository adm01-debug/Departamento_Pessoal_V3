-- Sidecar da 20261124150000_backup_logs_rls_policy.sql. SO LEITURA.
--
-- O que a migration garante: public.backup_logs com RLS LIGADA e sem leitura
-- anonima. A policy criada aqui ("backup_logs_tenant_all") foi refinada depois
-- por 20261125140000_backup_logs_revoke_anon_e_tenant_real (aplicada e no
-- ledger): o acesso de `authenticated` virou SELECT-only e o escopo passou a
-- usar public.pertence_a_empresa(empresa_id) em vez de claim do JWT. Por isso o
-- assert NAO se prende ao nome "backup_logs_tenant_all" -- ele deixou de existir
-- com a 20261125140000 -- e sim ao contrato: RLS ligada, anon sem privilegio e
-- ao menos uma policy de tenant derivada de empresa_id.
SELECT CASE
         WHEN to_regclass('public.backup_logs') IS NULL THEN 'ok'
         WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.backup_logs'::regclass) IS NOT TRUE
           THEN 'FALHOU: backup_logs com RLS desligada'
         WHEN has_table_privilege('anon', 'public.backup_logs', 'SELECT')
           THEN 'FALHOU: anon ainda consegue ler backup_logs'
         WHEN NOT EXISTS (
           SELECT 1 FROM pg_policies
           WHERE schemaname = 'public' AND tablename = 'backup_logs'
             AND coalesce(qual, '') || ' ' || coalesce(with_check, '') ILIKE '%pertence_a_empresa%'
         )
           THEN 'FALHOU: backup_logs sem policy de tenant por empresa_id (pertence_a_empresa)'
         ELSE 'ok'
       END;
