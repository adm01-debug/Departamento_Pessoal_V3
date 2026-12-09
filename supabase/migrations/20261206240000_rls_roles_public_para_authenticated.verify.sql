-- Sidecar da 20261206240000_rls_roles_public_para_authenticated.sql. SO LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, passo
-- "Verificar sidecars das migracoes"): a saida roda com `psql -At` e reprova se
-- QUALQUER linha nao vazia for diferente de `ok` (`grep -vx ok`) E reprova se a
-- saida for VAZIA. Um bloco DO imprime o rotulo "DO" no stdout, que reprova o
-- deploy mesmo com todas as assercoes passando -- por isso aqui a assercao e um
-- SELECT que emite SEMPRE exatamente uma linha de uma coluna ('ok' ou a
-- mensagem de falha), e o arquivo termina com `SELECT 'ok';`.
--
-- Unica assercao, a mesma do bloco DO original: nenhuma politica das 6 tabelas
-- com PII pode continuar atribuida a role `public` -- que no Postgres alcanca
-- TODAS as roles, `anon` incluida, e qualquer role criada no futuro. A
-- mensagem de falha agora tambem nomeia QUAIS politicas sobraram, em vez de so
-- contar.
WITH restantes AS (
  SELECT
    count(*) AS n,
    string_agg(tablename || '.' || policyname, ', ' ORDER BY tablename, policyname) AS quais
  FROM pg_policies
  WHERE schemaname = 'public'
    AND 'public' = ANY (roles)
    AND tablename IN (
      'audit_logs', 'auditoria_logs', 'auth_gov_br_sessions', 'empresas',
      'portal_notificacoes_settings', 'profiles'
    )
)
SELECT CASE
         WHEN n = 0 THEN 'ok'
         ELSE 'Ainda existem ' || n || ' política(s) com role public nas tabelas de PII: ' || quais
       END
FROM restantes;

SELECT 'ok';
