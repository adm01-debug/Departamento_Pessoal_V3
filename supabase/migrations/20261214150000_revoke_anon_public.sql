-- =============================================================================
-- 20261214150000_revoke_anon_public.sql
--
-- Problema medido em producao (14/12, somente leitura):
--   `anon` tinha 1.968 privilegios de tabela em `public` (SELECT/INSERT/UPDATE/
--   DELETE/REFERENCES/TRIGGER) sobre as 413 tabelas do schema. Ate a
--   20261214140000 a unica barreira era a policy, e 90 policies valiam para
--   {public} -- ou seja, visitante sem JWT dependia de uma unica camada.
--   Depois daquela migration nenhuma policy responde por `anon`, mas o GRANT
--   continua la: qualquer policy futura criada com TO public (ou uma view sem
--   security_invoker) reabre o acesso sem ninguem perceber.
--
-- Correcao: revogar todo privilegio de tabela/view/materialized view/foreign
--   table de `public` para `anon`. `authenticated` nao e tocado (2.408 grants
--   preservados). EXECUTE em funcoes NAO e tocado: as RPCs publicas de login,
--   redefinicao de senha e portal do candidato rodam como `anon` e continuam
--   funcionando (110 funcoes com EXECUTE para anon, medido).
--
-- Por que nao regride tela nenhuma: nenhum consumidor do front consulta tabela
--   como visitante -- o portal publico usa RPC SECURITY DEFINER validada por
--   token, e o restante exige sessao. Medido: `git grep` em `src/**` nao tem
--   acesso anonimo a tabela de `public`.
-- =============================================================================
BEGIN;

DO $do$
DECLARE
  r record;
  n_tab int := 0;
BEGIN
  FOR r IN
    SELECT c.relname, c.relkind
      FROM pg_class c
      JOIN pg_namespace ns ON ns.oid = c.relnamespace
     WHERE ns.nspname = 'public'
       AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
       AND has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', r.relname);
    n_tab := n_tab + 1;
  END LOOP;
  RAISE NOTICE 'revogados privilegios de anon em % relacoes de public', n_tab;
END
$do$;

COMMIT;