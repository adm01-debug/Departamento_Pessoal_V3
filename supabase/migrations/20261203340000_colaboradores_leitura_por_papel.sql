-- Etapa 053 (FA-03) - Fecha a leitura do cadastro de pessoal por papel.
--
-- Estado anterior: `colaboradores` tinha SEIS policies de SELECT que se somam
-- por OR, quatro delas no papel PUBLIC:
--   colaboradores_tenant_read        (PUBLIC)     pertence_a_empresa(empresa_id)
--   colaboradores_tenant_select      (authenticated) empresa_id = get_auth_empresa_id()
--   colaboradores_gestor_read        (authenticated) pode_gerir_pessoas(empresa_id)
--   colaboradores_self_read          (authenticated) user_id = auth.uid()
--   "Colaborador ve o proprio cadastro" (authenticated) user_id = auth.uid()
--   colab_select                     (PUBLIC)     empresa_id = user_empresa_id()
-- Resultado: qualquer usuario autenticado da empresa lia CPF, PIS e salario
-- de TODOS os colegas. A etapa 052 limpou o que a API devolve (view + RPC);
-- esta etapa fecha a porta da tabela-base.
--
-- Depois: leitura = o proprio cadastro OU quem gere pessoas/RH da empresa.
-- As duas policies antigas de gestor e de RH ficam intactas (nao ha regressao
-- de quem ja podia ler); as quatro de tenant saem.

-- 1) Derruba as quatro policies por tenant, pelo nome, fail-closed se nao achar.
DO $mig$
DECLARE
  _policy text;

BEGIN
  FOREACH _policy IN ARRAY ARRAY[
    'colaboradores_tenant_read',
    'colaboradores_tenant_select',
    'colab_select',
    'Colaborador vê o próprio cadastro'
  ] LOOP
    IF EXISTS (
      SELECT 1 FROM pg_policies
       WHERE schemaname = 'public' AND tablename = 'colaboradores' AND policyname = _policy
    ) THEN
      EXECUTE format('DROP POLICY %I ON public.colaboradores', _policy);
    END IF;
  END LOOP;
END
$mig$;

-- 2) Recria a policy de leitura do time com a regua por papel.
DROP POLICY IF EXISTS "colaboradores_time_read" ON public.colaboradores;
CREATE POLICY "colaboradores_time_read"
  ON public.colaboradores
  FOR SELECT
  TO authenticated
  USING (public.pode_gerir_rh(empresa_id) OR public.pode_gerir_pessoas(empresa_id));

COMMENT ON POLICY "colaboradores_time_read" ON public.colaboradores IS
  'Etapa 053: leitura do time exige papel de RH ou de gestao de pessoas. O proprio colaborador entra por colaboradores_self_read. Nao reabrir por tenant: a lista de colegas vai pela view v_colaboradores_pii_projetada (etapa 052), que mascara CPF/PIS/salario.';

-- 3) Conferencia final: nenhuma policy de SELECT pode ficar no papel PUBLIC.
DO $mig$
DECLARE
  _abertas int;
BEGIN
  SELECT count(*) INTO _abertas
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'colaboradores'
     AND cmd = 'SELECT'
     AND 'public' = ANY (roles);
  IF _abertas > 0 THEN
    RAISE EXCEPTION 'P0_053: % policy(s) de SELECT ainda abertas ao papel PUBLIC', _abertas;
  END IF;
END
$mig$;

-- 4) Matriz de permissao: `user` deixa de poder abrir a area de pessoal.
-- O seed de 20261117190000 concedeu ('user','colaboradores','read') = true e
-- isso e o que mantinha o menu e a rota abertos para quem nao cuida de pessoas.
-- A partir daqui o colaborador comum ve o PROPRIO cadastro (Meu perfil), nao a
-- lista dos colegas. UPDATE em vez de DELETE: a linha continua auditavel e o
-- rollback e um UPDATE de volta para true.
DO $mig$
BEGIN
  UPDATE public.permissions
     SET allowed = false
   WHERE role = 'user'::public.app_role
     AND resource = 'colaboradores'
     AND action = 'read'
     AND allowed = true;
END
$mig$;

-- 3) A leitura do proprio cadastro. A 053 documenta `colaboradores_self_read`
-- como o caminho do titular, mas nenhuma migration do repositorio a cria --
-- suposicao herdada do `01_baseline`. Sem ela o colaborador comum perde
-- acesso ao proprio cadastro (regressao), e o sidecar abaixo reprova.
DO $mig53$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'colaboradores'
       AND policyname = 'colaboradores_self_read'
  ) THEN
    CREATE POLICY "colaboradores_self_read" ON public.colaboradores
      FOR SELECT TO authenticated
      USING (user_id = auth.uid());
    RAISE NOTICE 'colaboradores: colaboradores_self_read criada (ausente no canonico)';
  END IF;
END
$mig53$;
