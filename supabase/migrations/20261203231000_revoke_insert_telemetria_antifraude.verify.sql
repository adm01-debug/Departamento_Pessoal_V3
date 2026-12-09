-- ok so se anon e authenticated perderam INSERT em login_attempts e rate_limit_logs,
-- se nenhuma policy de INSERT/ALL sobrou e se as funcoes que gravam de fato continuam
-- existindo (sem elas o freio de login para de registrar).
--
-- CONTRATO DE SAIDA (.github/workflows/canonical-migrations.yml, linhas 616/684/691):
-- o sidecar roda em `psql -At` e o gate aplica `grep -vx 'ok'` -- QUALQUER linha
-- nao-vazia diferente do literal `ok` reprova o lote inteiro, e saida vazia tambem
-- reprova. Logo: UM unico statement, UMA coluna, UMA linha. A versao anterior deste
-- arquivo emitia quatro statements; tres so imprimiam evidencia
-- (`privilegios|f|f|f|f`, uma linha por policy, `funcoes_de_gravacao|t`) e reprovavam
-- o lote mesmo com o banco em ordem. A evidencia virou comentario abaixo.
--
-- ASERCOES (uma por ramo WHEN, nesta ordem):
--   1. public.login_attempts existe -- a migration faz REVOKE incondicional nela; sem
--      este guarda, has_table_privilege() levantaria erro em vez de reprovar limpo.
--   2. public.rate_limit_logs existe (idem).
--   3. authenticated NAO tem INSERT em public.login_attempts.
--   4. authenticated NAO tem INSERT em public.rate_limit_logs.
--   5. anon NAO tem INSERT em public.login_attempts.
--   6. anon NAO tem INSERT em public.rate_limit_logs.
--   7. nenhuma policy de cmd INSERT ou ALL sobrou nas duas tabelas.
--   8. public.record_login_attempt(text,boolean,text) continua existindo.
--   9. public.record_failed_login(text,text) continua existindo.
--  10. public.check_rate_limit(text,text,uuid) continua existindo.
-- As asercoes 8-10 eram so evidencia (coluna `funcoes_presentes`) na versao anterior
-- -- nenhum ramo as checava, apesar de o cabecalho ja as prometer. Agora reprovam.
-- Nao ha caminho inerte nesta migration: ela faz REVOKE sem guarda de to_regclass,
-- entao tabela ausente e falha, nao estado aceitavel.
--
-- EVIDENCIA medida no canonico em 2026-12-09 (era impressa como coluna):
--   privilegios .......: auth_login_insert=f, auth_rate_insert=f,
--                        anon_login_insert=f, anon_rate_insert=f
--   policies_de_insert : nenhuma linha. As unicas policies vivas nas duas tabelas
--                        sao de leitura por admin:
--                          login_attempts  | Admins can view login attempts  | SELECT
--                          rate_limit_logs | Admins can view rate limit logs | SELECT
--   funcoes_de_gravacao: t -- as tres presentes (record_login_attempt(text,boolean,
--                        text), record_failed_login(text,text),
--                        check_rate_limit(text,text,uuid)).
SELECT CASE
         WHEN to_regclass('public.login_attempts') IS NULL
           THEN 'FALHOU: tabela public.login_attempts ausente'
         WHEN to_regclass('public.rate_limit_logs') IS NULL
           THEN 'FALHOU: tabela public.rate_limit_logs ausente'
         WHEN has_table_privilege('authenticated', 'public.login_attempts', 'INSERT')
           THEN 'FALHOU: authenticated ainda tem INSERT em login_attempts'
         WHEN has_table_privilege('authenticated', 'public.rate_limit_logs', 'INSERT')
           THEN 'FALHOU: authenticated ainda tem INSERT em rate_limit_logs'
         WHEN has_table_privilege('anon', 'public.login_attempts', 'INSERT')
           THEN 'FALHOU: anon ainda tem INSERT em login_attempts'
         WHEN has_table_privilege('anon', 'public.rate_limit_logs', 'INSERT')
           THEN 'FALHOU: anon ainda tem INSERT em rate_limit_logs'
         WHEN EXISTS (
           SELECT 1 FROM pg_catalog.pg_policies
            WHERE schemaname = 'public'
              AND tablename IN ('login_attempts', 'rate_limit_logs')
              AND cmd IN ('INSERT', 'ALL')
         ) THEN 'FALHOU: ainda ha policy de INSERT/ALL em login_attempts/rate_limit_logs'
         WHEN to_regprocedure('public.record_login_attempt(text,boolean,text)') IS NULL
           THEN 'FALHOU: funcao record_login_attempt(text,boolean,text) ausente'
         WHEN to_regprocedure('public.record_failed_login(text,text)') IS NULL
           THEN 'FALHOU: funcao record_failed_login(text,text) ausente'
         WHEN to_regprocedure('public.check_rate_limit(text,text,uuid)') IS NULL
           THEN 'FALHOU: funcao check_rate_limit(text,text,uuid) ausente'
         ELSE 'ok'
       END AS resultado;
