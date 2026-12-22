-- P0: a policy de leitura de public.query_telemetry decide pelo `role` do JWT
-- do Postgres, que nunca e 'admin' -- e o DEFEITO e o alerta.
--
-- MEDIDO NO CANONICO (leitura do repo):
--   20260522142107:9-11 cria "Telemetria vis?vel apenas para admins"
--     FOR SELECT USING (auth.jwt() ->> 'role' = 'admin').
--   O claim `role` do Supabase e o papel do Postgres na conexao: para o
--   navegador e 'authenticated', nunca 'admin' (admin e papel de APLICACAO,
--   em public.user_roles). A policy, entao, nunca deixa ninguem passar; e
--   porque nao filtra empresa_id nenhuma, o alerta
--   empresa_id_fora_das_policies (inventario/estado/banco.json) a lista.
--   20261013150000:31-43 (is_admin) e 20260912209000 (REVOKE da tabela para
--   authenticated) ja existem e continuam valendo: a tela /admin/telemetria
--   le por public.dp_telemetria_listar (20261210040000), nao pela tabela.
--
-- O QUE ESTA MIGRATION FAZ
--   Troca o predicado de JWT pelo predicado de aplicacao que ja existe no
--   repo: is_admin(auth.uid()) AND pertence_a_empresa(empresa_id). Assim a
--   policy deixa de ser um caminho morto e, se algum dia a tabela for
--   concedida a authenticated, ela ja nasce escopada por empresa.
--   Permissao de tabela nao e alterada: o REVOKE de 20260912209000 fica.
--
-- ACHADO NO VALIDATE (run 50134926471): o `DROP POLICY IF EXISTS` acima usava
-- o nome com encoding quebrado ("vis?vel"), mas o nome REAL no catalogo e
-- "Telemetria visivel apenas para admins" com acento e `roles =
-- {authenticated,dp_mcp_role}`. `DROP ... IF EXISTS` de nome inexistente nao
-- levanta erro -- so NAO DROPA NADA -- e a pos-condicao abortava o lote.
-- Medido via pg_policies no canonico frjbfeamybqsejlvmqbl:
--   Service role and admins can view telemetry | SELECT | {authenticated} |
--     is_admin(auth.uid())
--   Telemetria visivel apenas para admins      | SELECT |
--     {authenticated,dp_mcp_role} | (auth.jwt() ->> 'role') = 'admin'
--   Telemetria insert service role             | INSERT | {service_role}
-- Solucao: dropar por PREDICADO (qual contem auth.jwt()), nao por nome -- nome
-- com acento e fragil a encoding e a role extra dp_mcp_role faria o DROP por
-- nome sozinho deixar a policy viva de qualquer forma.
--
-- POR QUE pertence_a_empresa e NAO get_user_empresas: e a mesma funcao que
-- dp_telemetria_listar ja usa (20261210040000), entao tabela e RPC decidem
-- pela mesma regra -- nao ha caminho estreito e outro largo.

DROP POLICY IF EXISTS "Telemetria vis?vel apenas para admins" ON public.query_telemetry;

-- audit-migration-style: allow-silent-drop policy removida nesta migration; DROP e idempotencia do re-run.
DO $drops$
DECLARE
  v_policy record;
  v_sobras text;
BEGIN
  -- Por predicao, nao por nome: o nome real tem acento e a policy tambem se
  -- aplica a dp_mcp_role, entao nome literal nao e confiavel.
  FOR v_policy IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'query_telemetry'
      AND cmd IN ('SELECT', 'ALL')
      AND COALESCE(qual, '') LIKE '%auth.jwt()%'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.query_telemetry', v_policy.policyname);
  END LOOP;

  SELECT string_agg(tablename || '.' || policyname || ' roles=' || roles::text, ', ')
    INTO v_sobras
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'query_telemetry'
    AND cmd IN ('SELECT', 'ALL')
    AND COALESCE(qual, '') LIKE '%auth.jwt()%';
  IF v_sobras IS NOT NULL THEN
    RAISE EXCEPTION 'pos-drop: policy de telemetria por JWT sobreviveu a migration (%)', v_sobras;
  END IF;
END
$drops$;

CREATE POLICY "query_telemetry_admin_da_empresa" ON public.query_telemetry
  FOR SELECT TO authenticated
  USING (
    public.is_admin(auth.uid())
    AND public.pertence_a_empresa(empresa_id)
  );

-- Pos-condicao: a policy nova existe com o predicado de aplicacao, e nenhuma
-- policy de leitura de query_telemetry voltou a decidir por JWT.
DO $pos$
DECLARE
  v_qual text;
BEGIN
  SELECT qual INTO v_qual
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'query_telemetry'
    AND policyname = 'query_telemetry_admin_da_empresa'
    AND cmd = 'SELECT'
    AND 'authenticated' = ANY (roles);

  IF v_qual IS NULL THEN
    RAISE EXCEPTION 'pos-condicao: query_telemetry_admin_da_empresa ausente';
  END IF;
  IF v_qual NOT LIKE '%is_admin%' OR v_qual NOT LIKE '%pertence_a_empresa%' THEN
    RAISE EXCEPTION 'pos-condicao: policy de telemetria sem is_admin E pertence_a_empresa (%)', v_qual;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'query_telemetry'
      AND cmd IN ('SELECT', 'ALL')
      AND (
        COALESCE(qual, '') LIKE '%auth.jwt()%'
        OR COALESCE(qual, '') LIKE '%auth.role()%'
      )
  ) THEN
    RAISE EXCEPTION 'pos-condicao: sobrou policy de leitura de telemetria decidindo por JWT';
  END IF;
END
$pos$;
