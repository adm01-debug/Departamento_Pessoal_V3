-- =============================================================================
-- Sidecar de verificacao da 20261214150000_revoke_anon_public.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

-- 1. `anon` nao tem mais nenhum privilegio de tabela/view em public.
SELECT CASE
  WHEN count(*) = 0 THEN 'ok'
  ELSE 'FALHOU: ' || count(*)::text || ' relacoes de public ainda concedem privilegio a anon'
END
  FROM pg_class c
  JOIN pg_namespace ns ON ns.oid = c.relnamespace
 WHERE ns.nspname = 'public'
   AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
   AND has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER');

-- 2. `authenticated` preservado: >= 2.408 privilegios de tabela medidos em 14/12.
SELECT CASE
  WHEN count(*) >= 2400 THEN 'ok'
  ELSE 'FALHOU: authenticated ficou com ' || count(*)::text || ' privilegios de tabela (esperado >= 2400)'
END
  FROM information_schema.role_table_grants
 WHERE table_schema = 'public' AND grantee = 'authenticated';

-- 3. As RPCs publicas continuam executaveis por `anon` (login, portal do
--    candidato, redefinicao de senha): EXECUTE em funcoes nao foi revogado.
SELECT CASE
  WHEN count(*) >= 100 THEN 'ok'
  ELSE 'FALHOU: so ' || count(*)::text || ' funcoes de public com EXECUTE para anon (esperado >= 100)'
END
  FROM pg_proc p
  JOIN pg_namespace ns ON ns.oid = p.pronamespace
 WHERE ns.nspname = 'public'
   AND has_function_privilege('anon', p.oid, 'EXECUTE');

-- 4. Nenhuma policy foi perdida no caminho (706 medidas apos a 140000).
SELECT CASE
  WHEN count(*) >= 700 THEN 'ok'
  ELSE 'FALHOU: apenas ' || count(*)::text || ' policies em public'
END
  FROM pg_policies WHERE schemaname = 'public';