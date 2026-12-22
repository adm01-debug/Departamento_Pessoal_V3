-- P0: a fila de processamento passa a enxergar so as empresas do proprio
-- usuario, e nao mais a fila de qualquer empresa em que ele tiver tarefas.
--
-- MEDIDO NO CANONICO (leitura do repo):
--   20260522150310:20-25 cria "Usu?rios podem ver suas pr?prias tarefas"
--     FOR SELECT USING (auth.uid() = usuario_id) -- so o autor;
--   a tabela tem empresa_id (20260522150310:12) e nenhuma policy usa essa
--     coluna. Resultado: o dono do processo le a fila da propria conta, mas
--     quem administra em outra empresa nao ve a fila que ele mesmo disparou
--     naquela empresa pelo painel, e nao ha leitura de gestor/rh/admin.
--   O alerta empresa_id_fora_das_policies (inventario/estado/banco.json)
--     lista fila_processamento por nao filtrar empresa.
--
-- O QUE ESTA MIGRATION FAZ
--   Substitui a policy unica por tres regras de LEITURA, todas exigindo a
--   empresa do vinculo persistido (get_user_empresas):
--     * fila_processamento_autor     -- o proprio autor, como antes;
--     * fila_processamento_gestor_rh -- gestor/rh/admin da empresa da linha,
--       inclusive para tarefa sem autor;
--     * fila_processamento_admin     -- admin da empresa da linha.
--   Nenhuma permissao de escrita e concedida a authenticated: INSERT/UPDATE
--   continuam exclusivos de service_role (edge functions enfileiram).
--
-- POR QUE get_user_empresas e NAO o claim da sessao: o claim `empresa_id` vem
-- do cliente; o vinculo so muda no servidor (user_empresas).
--
-- IMPACTO ESPERADO: nenhuma tela lista fila_processamento diretamente hoje
-- (a leitura e por poll de id em edge function com service_role); a perda de
-- acesso de um usuario a tarefa de OUTRA empresa em que ele tambem tem
-- vinculo e o comportamento pretendido.

-- O nome no catalogo tem acento ("Usuarios podem ver suas proprias tarefas",
-- com acento) e a policy se aplica a {authenticated,dp_mcp_role} -- medido via
-- pg_policies no canonico. O nome literal com `?` (encoding quebrado) NAO
-- encontra a policy: `DROP POLICY IF EXISTS` de nome inexistente e silencioso e
-- nao dropa nada. Por isso a remocao e por predicado, nao por nome.
--
-- audit-migration-style: allow-silent-drop policy removida nesta migration; DROP e idempotencia do re-run.
DO $drops$
DECLARE
  v_policy record;
  v_sobras text;
BEGIN
  FOR v_policy IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'fila_processamento'
      AND cmd IN ('SELECT', 'ALL')
      AND COALESCE(qual, '') LIKE '%auth.uid() = usuario_id%'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.fila_processamento', v_policy.policyname);
  END LOOP;

  SELECT string_agg(tablename || '.' || policyname || ' roles=' || roles::text, ', ')
    INTO v_sobras
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'fila_processamento'
    AND cmd IN ('SELECT', 'ALL')
    AND COALESCE(qual, '') LIKE '%auth.uid() = usuario_id%';
  IF v_sobras IS NOT NULL THEN
    RAISE EXCEPTION 'pos-drop: policy antiga de fila_processamento sobreviveu a migration (%)', v_sobras;
  END IF;
END
$drops$;

CREATE POLICY "fila_processamento_autor" ON public.fila_processamento
  FOR SELECT TO authenticated
  USING (
    auth.uid() = usuario_id
    AND empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
  );

-- is_admin() e auto-escopado (20261013150000:31-43: so responde sobre o
-- proprio auth.uid()); has_role/get_user_roles sao GLOBAIS (nao filtram
-- empresa) e estao REVOGADAS para authenticated (20260619153352:4), e
-- authenticated nao tem SELECT em user_roles -- por isso o papel e lido por
-- uma funcao SECURITY DEFINER auto-escopada, como is_admin.
CREATE OR REPLACE FUNCTION public.dp_e_gestor_ou_rh(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (_user_id = auth.uid() OR auth.uid() IS NULL)
    AND EXISTS (
      SELECT 1
      FROM public.user_roles
      WHERE user_id = _user_id
        AND role IN ('gestor'::public.app_role, 'rh'::public.app_role)
    )
$$;

COMMENT ON FUNCTION public.dp_e_gestor_ou_rh(uuid) IS
  'Gestor/rh do usuario, com auto-escopo (so responde sobre o proprio '
  'auth.uid()). Existe para policies de fila por empresa; has_role e global '
  'e esta revogada para authenticated.';

REVOKE EXECUTE ON FUNCTION public.dp_e_gestor_ou_rh(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dp_e_gestor_ou_rh(uuid) TO authenticated, service_role;

CREATE POLICY "fila_processamento_gestor_rh" ON public.fila_processamento
  FOR SELECT TO authenticated
  USING (
    empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
    AND (
      public.is_admin(auth.uid())
      OR public.dp_e_gestor_ou_rh(auth.uid())
    )
  );

CREATE POLICY "fila_processamento_admin" ON public.fila_processamento
  FOR SELECT TO authenticated
  USING (
    empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
    AND public.is_admin(auth.uid())
  );

-- Pos-condicao: as tres policies existem em SELECT/authenticated, todas com
-- filtro de empresa; nenhuma policy de escrita foi aberta a authenticated.
DO $pos$
DECLARE
  v_falta text;
BEGIN
  SELECT string_agg(esperada.policyname, ', ') INTO v_falta
  FROM (VALUES
    ('fila_processamento_autor'),
    ('fila_processamento_gestor_rh'),
    ('fila_processamento_admin')
  ) AS esperada(policyname)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = 'fila_processamento'
      AND p.policyname = esperada.policyname
      AND p.cmd = 'SELECT'
      AND 'authenticated' = ANY (p.roles)
      AND COALESCE(p.qual, '') LIKE '%empresa_id%'
  );
  IF v_falta IS NOT NULL THEN
    RAISE EXCEPTION 'pos-condicao: policy de fila_processamento ausente ou sem escopo: %', v_falta;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'fila_processamento'
      AND 'authenticated' = ANY (roles)
      AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  ) THEN
    RAISE EXCEPTION 'pos-condicao: fila_processamento ganhou escrita para authenticated';
  END IF;
END
$pos$;
