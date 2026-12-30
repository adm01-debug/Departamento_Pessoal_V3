-- ============================================================================
-- Fecha a exposicao de 2 RPC SECURITY DEFINER sem prova de autorizacao
-- ----------------------------------------------------------------------------
-- ACHADO (medido no canonico em 21/12/2026):
--   POST /rest/v1/rpc/tem_permissao com a chave publica -> HTTP 200 (responde
--   sobre qualquer _user_id); POST /rest/v1/rpc/provisionar_holerite com id
--   inexistente -> HTTP 204 (executa e e no-op). O gate
--   `scripts/audit-secdef-authz.mjs` acusa as duas no job
--   `Integridade do banco canonico (live)` da main, que esta vermelho desde
--   21/12 por causa disso.
--
-- 1) public.tem_permissao(uuid, text, text) — nasceu na 20261219110000 sem
--    REVOKE/GRANT, entao herdou o EXECUTE de PUBLIC (anon inclusive), e o
--    corpo aceitava qualquer _user_id: com EXECUTE para anon era um oraculo de
--    "o usuario X tem a permissao Y". Fecha em duas camadas:
--      a) REVOKE de PUBLIC/anon (o front e as policies chamam por
--         `authenticated`, onde auth.uid() existe);
--      b) corpo auto-escopado, como is_admin (20261013150000): so responde
--         true para o proprio auth.uid() ou sob a role service_role.
--
-- 2) public.provisionar_holerite(uuid) — nasceu na 20261218110000 sem
--    REVOKE/GRANT; o unico chamador e o trigger calculate_provisao_do_holerite
--    (`trigger_provisao_holerite`) e o backfill da propria migration. Nao e
--    RPC: fecha para anon e authenticated.
--
-- Comportamento do gatilho e das policies de auditoria (20261219110000)
-- permanece identico: elas chamam com auth.uid() sob `authenticated`.
-- ============================================================================

-- 1) Primitivo de autorizacao: so sessao autenticada ou backend (service_role).
CREATE OR REPLACE FUNCTION public.tem_permissao(_user_id uuid, _recurso text, _acao text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT (
      _user_id = auth.uid()
      OR current_setting('role', true) = 'service_role'
    )
    AND EXISTS (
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

COMMENT ON FUNCTION public.tem_permissao(uuid, text, text) IS
  'Primitivo de autorizacao sobre public.permissions (mesma categoria de has_role/is_admin). Auto-escopado: so responde true para auth.uid() ou sob service_role. EXECUTE revogado de anon em 20261221110000.';

-- 2) Rotina interna de provisionamento (CPC 25): so o gatilho e o backend.
REVOKE ALL ON FUNCTION public.provisionar_holerite(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provisionar_holerite(uuid) TO service_role;

COMMENT ON FUNCTION public.provisionar_holerite(uuid) IS
  'Provisao mensal de 13o/ferias/encargos de UM holerite (CPC 25). Substitui o trigger quebrado de folhas_pagamento, que lia NEW.colaborador_id — coluna inexistente — e falhava em 100% das execucoes. Rotina interna: EXECUTE revogado de anon/authenticated em 20261221110000 (so o gatilho e o backend a chamam).';
