-- ok so se anon e authenticated perderam INSERT em login_attempts e rate_limit_logs,
-- se nenhuma policy de INSERT/ALL sobrou e se as funcoes que gravam de fato continuam
-- existindo (sem elas o freio de login para de registrar).
SELECT 'privilegios' AS checagem,
       has_table_privilege('authenticated', 'public.login_attempts', 'INSERT') AS auth_login_insert,
       has_table_privilege('authenticated', 'public.rate_limit_logs', 'INSERT') AS auth_rate_insert,
       has_table_privilege('anon', 'public.login_attempts', 'INSERT') AS anon_login_insert,
       has_table_privilege('anon', 'public.rate_limit_logs', 'INSERT') AS anon_rate_insert;

SELECT 'policies_de_insert' AS checagem, tablename, policyname, cmd
FROM pg_catalog.pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('login_attempts', 'rate_limit_logs')
  AND cmd IN ('INSERT', 'ALL')
ORDER BY 2, 3;

SELECT 'funcoes_de_gravacao' AS checagem,
       to_regprocedure('public.record_login_attempt(text,boolean,text)') IS NOT NULL
     AND to_regprocedure('public.record_failed_login(text,text)') IS NOT NULL
     AND to_regprocedure('public.check_rate_limit(text,text,uuid)') IS NOT NULL AS funcoes_presentes;

SELECT CASE
         WHEN has_table_privilege('authenticated', 'public.login_attempts', 'INSERT')
           OR has_table_privilege('authenticated', 'public.rate_limit_logs', 'INSERT')
           OR has_table_privilege('anon', 'public.login_attempts', 'INSERT')
           OR has_table_privilege('anon', 'public.rate_limit_logs', 'INSERT')
           THEN 'FALHOU: ainda ha INSERT para anon/authenticated'
         WHEN EXISTS (
           SELECT 1 FROM pg_catalog.pg_policies
           WHERE schemaname = 'public'
             AND tablename IN ('login_attempts', 'rate_limit_logs')
             AND cmd IN ('INSERT', 'ALL')
         ) THEN 'FALHOU: ainda ha policy de INSERT/ALL'
         ELSE 'ok'
       END AS resultado;