-- Isolamento por empresa em public.ferias (RBAC multi-tenant).
--
-- Ate aqui o unico grant efetivo da tabela para `authenticated` era a policy
-- permissiva "Authenticated users can manage ferias" (FOR ALL USING true),
-- criada em 20251216170845: qualquer usuario autenticado lia/gravava ferias de
-- QUALQUER empresa. Esta migration aplica o predicado de tenant que ja e usado
-- nas demais tabelas do dominio (public.user_belongs_to_empresa).
--
-- Origem: trabalho parcial de outro agente preservado em
-- docs/resgate-bd-docker/0e8ae4418ef3.sql (banco Docker orfao); aqui vira
-- migration canonica, idempotente e com prova em .verify.sql.

DO $$
BEGIN
  IF to_regclass('public.ferias') IS NULL THEN
    RAISE NOTICE 'public.ferias inexistente; nada a isolar';
    RETURN;
  END IF;

  IF to_regprocedure('public.user_belongs_to_empresa(uuid, uuid)') IS NULL THEN
    RAISE EXCEPTION 'user_belongs_to_empresa(uuid, uuid) ausente; nao isolar ferias sem o predicado padrao';
  END IF;

  -- As policies permissivas continuam existindo (FOR ALL), mas RLS soma as
  -- policies permissivas por OR; a leitura passa a exigir o predicado apenas
  -- porque elas sao removidas aqui.
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ferias'
             AND policyname = 'Authenticated users can manage ferias') THEN
    EXECUTE 'DROP POLICY "Authenticated users can manage ferias" ON public.ferias';
  END IF;
  DROP POLICY IF EXISTS ferias_tenant_isol ON public.ferias;

  CREATE POLICY ferias_tenant_isol ON public.ferias
    FOR ALL
    TO authenticated
    USING (public.user_belongs_to_empresa(auth.uid(), empresa_id))
    WITH CHECK (public.user_belongs_to_empresa(auth.uid(), empresa_id));
END $$;
