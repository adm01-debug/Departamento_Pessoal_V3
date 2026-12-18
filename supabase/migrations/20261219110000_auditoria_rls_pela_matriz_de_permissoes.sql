-- Etapa 217 da QA: alinhar quem pode ver a auditoria.
--
-- O front ja decidia pelo recurso `auditoria.read` da matriz
-- `public.permissions` (semeada com admin, gestor e rh = true em
-- 20251220135248), mas a RLS de `audit_log_unified` e
-- `audit_log_unified_archive` exigia `public.is_admin(auth.uid())`.
-- Resultado medido: gestor e rh abriam a tela e recebiam tabela vazia,
-- porque a policy cortava as linhas que a rota tinha autorizado.
--
-- A regra agora e uma so: quem tem `auditoria.read` na matriz le, sempre
-- limitado as empresas do proprio usuario. `is_admin` continua valendo
-- como atalho, para a auditoria nao desaparecer caso a linha da matriz
-- seja removida por engano.

CREATE OR REPLACE FUNCTION public.tem_permissao(_user_id uuid, _recurso text, _acao text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.permissions p
      ON p.role = ur.role
     AND p.resource = _recurso
     AND p.action = _acao
    WHERE ur.user_id = _user_id
      AND p.allowed
  );
$$;

REVOKE ALL ON FUNCTION public.tem_permissao(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tem_permissao(uuid, text, text) TO authenticated, service_role;

-- audit-migration-style: allow-silent-drop substituicao idempotente — a policy antiga e recriada logo abaixo no estado final, e o sidecar exige que a policy nova exista nas duas tabelas (pg_policies + RAISE EXCEPTION), entao uma substituicao que nao deixe a policy no lugar reprova o lote inteiro.
DROP POLICY IF EXISTS "audit_log_unified_admin_da_empresa" ON public.audit_log_unified;
-- audit-migration-style: allow-silent-drop reaplicavel: remove a propria policy antes de recriar, para que um segundo ciclo do lote nao aborte no meio e deixe o banco pela metade.
DROP POLICY IF EXISTS "audit_log_unified_quem_tem_auditoria_read" ON public.audit_log_unified;
CREATE POLICY "audit_log_unified_quem_tem_auditoria_read" ON public.audit_log_unified
  FOR SELECT TO authenticated
  USING (
    (
      public.is_admin(auth.uid())
      OR public.tem_permissao(auth.uid(), 'auditoria', 'read')
    )
    AND empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
  );

-- audit-migration-style: allow-silent-drop substituicao idempotente — a policy antiga e recriada logo abaixo no estado final, e o sidecar exige que a policy nova exista nas duas tabelas (pg_policies + RAISE EXCEPTION), entao uma substituicao que nao deixe a policy no lugar reprova o lote inteiro.
DROP POLICY IF EXISTS "audit_log_unified_archive_admin_da_empresa" ON public.audit_log_unified_archive;
-- audit-migration-style: allow-silent-drop reaplicavel: remove a propria policy antes de recriar, para que um segundo ciclo do lote nao aborte no meio e deixe o banco pela metade.
DROP POLICY IF EXISTS "audit_log_unified_archive_quem_tem_auditoria_read" ON public.audit_log_unified_archive;
CREATE POLICY "audit_log_unified_archive_quem_tem_auditoria_read" ON public.audit_log_unified_archive
  FOR SELECT TO authenticated
  USING (
    (
      public.is_admin(auth.uid())
      OR public.tem_permissao(auth.uid(), 'auditoria', 'read')
    )
    AND empresa_id IN (SELECT public.get_user_empresas(auth.uid()))
  );
