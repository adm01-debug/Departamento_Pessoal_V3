-- P0: a leitura do registro de auditoria deixa de ser "admin de qualquer
-- empresa" e passa a ser "admin da empresa do proprio registro".
--
-- MEDIDO NO CANONICO (leitura do repo):
--   20260712222818:25-29 cria "Admins can view unified audit log" FOR SELECT
--     TO authenticated USING (has_role(auth.uid(), 'admin'))
--     -- sem empresa_id;
--   20260712232544:14-18 cria "Admins podem ler audit archive" com a MESMA
--     regra, tambem sem empresa_id.
-- Resultado em producao: um admin da empresa A le a trilha de auditoria da
-- empresa B -- CPF, salario, desligamento, tudo (alerta
-- empresa_id_fora_das_policies, inventario/estado/banco.json: 7 tabelas; estas
-- sao as duas de auditoria).
--
-- O QUE ESTA MIGRATION FAZ
--   Troca a condicao por is_admin(auth.uid()) AND
--     empresa_id IN (SELECT get_user_empresas(auth.uid()))
--   nas duas tabelas de auditoria.
--
-- POR QUE SO get_user_empresas (vinculo persistido) e NAO o claim da sessao:
-- o claim `empresa_id` vem do cliente, entao um admin de qualquer empresa
-- poderia apontar o claim para outra empresa e voltar a ler a trilha dela --
-- exatamente o buraco que esta migration fecha. O vinculo so muda no servidor
-- (user_empresas). Registro com empresa_id NULL (acao de plataforma, ex.:
-- cron) fica visivel apenas a quem passa por fora da RLS: preferimos esconder
-- a alargar. service_role continua fora da RLS.
--
-- IMPACTO ESPERADO: a tela de auditoria (audit_log_unified) passa a mostrar
-- so a trilha da(s) empresa(s) do usuario. Nenhuma edge function depende de
-- authenticated ler audit_log_unified (usa service_role).

DROP POLICY IF EXISTS "Admins can view unified audit log" ON public.audit_log_unified;
DROP POLICY IF EXISTS "Admins podem ler audit archive" ON public.audit_log_unified_archive;

DO $drops$
DECLARE
  v_sobras text;
BEGIN
  SELECT string_agg(tablename || '.' || policyname, ', ') INTO v_sobras
  FROM pg_policies
  WHERE schemaname = 'public'
    AND (
      (tablename = 'audit_log_unified' AND policyname = 'Admins can view unified audit log')
      OR (tablename = 'audit_log_unified_archive' AND policyname = 'Admins podem ler audit archive')
    );
  IF v_sobras IS NOT NULL THEN
    RAISE EXCEPTION 'pos-drop: policy de auditoria sem escopo de empresa sobreviveu a migration (%)', v_sobras;
  END IF;
END
$drops$;

CREATE POLICY "audit_log_unified_admin_da_empresa" ON public.audit_log_unified
  FOR SELECT TO authenticated
  USING (
    public.is_admin(auth.uid())
    AND (
      empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
    )
  );

CREATE POLICY "audit_log_unified_archive_admin_da_empresa" ON public.audit_log_unified_archive
  FOR SELECT TO authenticated
  USING (
    public.is_admin(auth.uid())
    AND (
      empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
    )
  );

-- Pos-condicao: as duas policies novas existem no formato certo, com filtro de
-- empresa, e nenhuma policy de auditoria ficou sem escopo.
DO $pos$
DECLARE
  v_falta text;
BEGIN
  SELECT string_agg(esperada.tablename || '.' || esperada.policyname, ', ') INTO v_falta
  FROM (VALUES
    ('audit_log_unified', 'audit_log_unified_admin_da_empresa'),
    ('audit_log_unified_archive', 'audit_log_unified_archive_admin_da_empresa')
  ) AS esperada(tablename, policyname)
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = esperada.tablename
      AND p.policyname = esperada.policyname
      AND p.cmd = 'SELECT'
      AND 'authenticated' = ANY (p.roles)
      AND COALESCE(p.qual, '') LIKE '%is_admin%'
      AND COALESCE(p.qual, '') LIKE '%empresa_id%'
  );
  IF v_falta IS NOT NULL THEN
    RAISE EXCEPTION 'pos-condicao: policy de auditoria ausente ou sem escopo de empresa: %', v_falta;
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('audit_log_unified', 'audit_log_unified_archive')
      AND 'authenticated' = ANY (roles)
      AND cmd IN ('SELECT', 'ALL')
      AND COALESCE(qual, '') NOT LIKE '%empresa_id%'
      AND btrim(COALESCE(qual, '')) <> 'true'
  ) THEN
    RAISE EXCEPTION 'pos-condicao: sobrou policy de auditoria para authenticated sem filtro de empresa';
  END IF;
END
$pos$;
