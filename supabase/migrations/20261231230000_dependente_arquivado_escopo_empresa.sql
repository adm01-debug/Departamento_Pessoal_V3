-- A 20261229124000 criou a política dependente_arquivado_nao_aparece (RESTRICTIVE,
-- SELECT) só com "arquivado_em IS NULL". A auditoria de RLS sobre PII
-- (scripts/audit-rls-pii.mjs, passo "Regressão de RLS sobre PII" do job
-- Integridade do banco canônico) reprova política sobre tabela com PII sem
-- escopo de empresa ou auth.uid(): a política sozinha não diz quem lê.
--
-- Ela continua RESTRICTIVE — só restringe o que as outras políticas já liberam,
-- nunca amplia. O escopo de empresa entra no predicado para a intenção ficar
-- explícita e o gate passar a medir o isolamento real.
CREATE OR REPLACE FUNCTION public.fn_dependente_arquivado_nao_aparece(_empresa_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $fn$
  SELECT public.pertence_a_empresa(_empresa_id);
$fn$;
REVOKE ALL ON FUNCTION public.fn_dependente_arquivado_nao_aparece(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_dependente_arquivado_nao_aparece(uuid) TO authenticated, service_role;

DO $migration$
DECLARE
  policy_exists boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'dependentes'
      AND policyname = 'dependente_arquivado_nao_aparece'
  ) INTO policy_exists;

  IF NOT policy_exists THEN
    RAISE EXCEPTION
      'Migration esperava a policy "dependente_arquivado_nao_aparece" viva em public.dependentes e não a encontrou -- confirmar ao vivo antes de reaplicar.';
  END IF;

  CREATE POLICY dependente_arquivado_nao_aparece_novo ON public.dependentes
    AS RESTRICTIVE FOR SELECT TO authenticated
    USING (arquivado_em IS NULL AND public.fn_dependente_arquivado_nao_aparece(empresa_id));

  DROP POLICY "dependente_arquivado_nao_aparece" ON public.dependentes;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'dependentes'
      AND policyname = 'dependente_arquivado_nao_aparece'
  ) THEN
    RAISE EXCEPTION
      'DROP POLICY "dependente_arquivado_nao_aparece" em public.dependentes não removeu a policy -- investigar.';
  END IF;
END
$migration$;

-- A política nova passa a ser a dona do nome antigo nos próximos deploys:
ALTER POLICY dependente_arquivado_nao_aparece_novo ON public.dependentes
  RENAME TO dependente_arquivado_nao_aparece;
