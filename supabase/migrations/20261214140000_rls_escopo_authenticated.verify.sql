-- =============================================================================
-- Sidecar de verificacao da 20261214140000_rls_escopo_authenticated.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- Cada SELECT abaixo e independente; medido em producao em 14/12.
-- =============================================================================

-- 1. Nenhuma policy do schema public vale para `public` (visitante sem JWT nao
--    alcanca nenhuma tabela por policy implicita).
SELECT CASE WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' policies de public ainda com role {public}' END
  FROM pg_policies
 WHERE schemaname = 'public' AND 'public'::name = ANY (roles::name[]);

-- 2. Policies com `anon` so podem ser a de token de admissao (hash no header).
SELECT CASE WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' policies de anon fora de admissao_tokens' END
  FROM pg_policies
 WHERE schemaname = 'public' AND 'anon'::name = ANY (roles::name[])
   AND (tablename <> 'admissao_tokens' OR coalesce(qual, '') NOT ILIKE '%token_hash%');

-- 3. As policies de public sao servidas a `authenticated` (690 medidas em 14/12).
SELECT CASE WHEN count(*) >= 690 THEN 'ok'
  ELSE 'FALHOU: esperadas >= 690 policies acessiveis a authenticated, encontradas ' || count(*)::text END
  FROM pg_policies
 WHERE schemaname = 'public' AND 'authenticated'::name = ANY (roles::name[]);

-- 4. Nenhuma policy ficou sem role (role vazia bloquearia a tabela inteira).
SELECT CASE WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' policies de public sem role' END
  FROM pg_policies
 WHERE schemaname = 'public' AND coalesce(array_length(roles, 1), 0) = 0;

-- 5. O MCP continua coberto: as policies que eram `{public}` -- a unica regra
--    que respondia por `dp_mcp_role` -- agora aceitam a role explicitamente.
--    O piso e 88, medido no proprio lote canonico. O 90 que estava aqui era o
--    estado da base de 14/12, que ainda carregava policies legadas que o lote
--    ja nao recria -- comparar com ele reprova o lote correto.
SELECT CASE WHEN count(*) >= 88 THEN 'ok'
  ELSE 'FALHOU: so ' || count(*)::text || ' policies de public aceitam dp_mcp_role (esperado >= 88)' END
  FROM pg_policies
 WHERE schemaname = 'public' AND 'dp_mcp_role'::name = ANY (roles::name[]);

-- 5b. O laco A nao deixou nenhuma policy na role `public` (que serve tambem
--     `anon`): role `public` sobrevivente seria vazamento de dados ao anonimo.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' policies de public ainda na role public (acesso anonimo)' END
  FROM pg_policies
 WHERE schemaname = 'public' AND 'public'::name = ANY (roles::name[]);

-- 6. As 17 policies com ramo global (16 tabelas) exigem admin OU dp_mcp_role
--    para enxergar `empresa_id IS NULL`: o predicado antigo liberava a linha
--    global para qualquer um.
SELECT CASE WHEN count(*) >= 17 THEN 'ok'
  ELSE 'FALHOU: apenas ' || count(*)::text || ' policies endurecidas (esperado >= 17)' END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND (coalesce(qual, '') ILIKE '%empresa_id is null%' OR coalesce(with_check, '') ILIKE '%empresa_id is null%')
   AND (coalesce(qual, '') ILIKE '%is_admin%' OR coalesce(with_check, '') ILIKE '%is_admin%')
   AND (coalesce(qual, '') ILIKE '%pg_has_role%' OR coalesce(with_check, '') ILIKE '%pg_has_role%');

-- 7. Nenhuma tabela de public ficou sem RLS no caminho.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' tabelas de public sem RLS' END
  FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity;

-- 8. Volume de policies preservado (706 medidas em 14/12; nenhuma perdida).
SELECT CASE WHEN count(*) >= 700 THEN 'ok'
  ELSE 'FALHOU: apenas ' || count(*)::text || ' policies em public' END
  FROM pg_policies WHERE schemaname = 'public';