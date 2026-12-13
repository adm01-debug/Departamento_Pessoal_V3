-- =============================================================================
-- Sidecar de verificacao da 20261214140000_rls_escopo_authenticated.sql
-- Roda no dry-run (antes do COMMIT) e depois do apply, no canonico.
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. Nenhuma policy do schema public vale para `public`: visitante sem JWT nao
--    le nem escreve nenhuma tabela por policy implicita. A unica policy com
--    `anon` explicito e `admissao_tokens.anon_select_own_token_via_header`,
--    que exige o hash do token no header (design, medido em 14/12).
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' policies de public ainda com role {public}'
END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND 'public'::name = ANY (roles::name[]);

-- 1b. Policies com `anon` so podem ser a de token de admissao (hash no header).
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' policies de anon fora de admissao_tokens'
END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND 'anon'::name = ANY (roles::name[])
   AND (tablename <> 'admissao_tokens' OR coalesce(qual, '') NOT ILIKE '%token_hash%');

-- 2. As policies de public sao servidas a `authenticated` (nenhuma perdida: a
--    contagem tem de ser a mesma de antes do apply -- 690 medidas em 14/12).
SELECT CASE
  WHEN count(*) >= 690 THEN 'ok'
  ELSE 'FALHOU: esperadas >= 690 policies acessiveis a authenticated, encontradas ' || count(*)::text
END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND 'authenticated'::name = ANY (roles::name[]);

-- 3. Nenhuma policy ficou sem role: role vazia bloquearia a tabela inteira.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' policies de public sem role'
END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND coalesce(array_length(roles, 1), 0) = 0;

-- 4. O MCP continua coberto: toda policy de public que responde por leitura
--    tambem aceita `dp_mcp_role` (quando a role existe). Sem isso o bridge
--    devolveria 0 linhas em cargos, paises, permissoes etc.
SELECT CASE
  WHEN NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dp_mcp_role') THEN 'ok'
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' policies de public nao aceitam dp_mcp_role'
END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND 'authenticated'::name = ANY (roles::name[])
   AND NOT ('dp_mcp_role'::name = ANY (roles::name[]));

-- 5. O ramo global endurecido: nenhuma policy pode manter `empresa_id IS NULL`
--    sem exigir admin (o predicado antigo liberava a linha para qualquer um).
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' policies ainda liberam empresa_id nulo sem is_admin'
END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND (coalesce(qual, '') ILIKE '%empresa_id is null%' OR coalesce(with_check, '') ILIKE '%empresa_id is null%')
   AND coalesce(qual, '') NOT ILIKE '%is_admin%'
   AND coalesce(with_check, '') NOT ILIKE '%is_admin%';

-- 6. As 17 policies endurecidas continuam existindo (nenhuma apagada, nenhuma
--    tabela perdeu o predicado no lugar dele).
SELECT CASE
  WHEN count(*) = 16 THEN 'ok'
  ELSE 'FALHOU: esperadas 16 tabelas com ramo global endurecido, encontradas ' || count(*)::text
END
  FROM (
    SELECT DISTINCT tablename
      FROM pg_policies
     WHERE schemaname = 'public'
       AND (coalesce(qual, '') ILIKE '%is_admin%' AND coalesce(qual, '') ILIKE '%pertence_a_empresa%')
  ) x;

-- 7. Nenhuma tabela perdeu RLS e a contagem de policies nao caiu: a migration
--    altera, nao apaga.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' tabelas de public ficaram sem RLS'
END
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity;

SELECT CASE
  WHEN count(*) >= 706 THEN 'ok'
  ELSE 'FALHOU: esperadas >= 706 policies em public (706 medidas em 14/12), encontradas ' || count(*)::text
END
  FROM pg_policies
 WHERE schemaname = 'public';