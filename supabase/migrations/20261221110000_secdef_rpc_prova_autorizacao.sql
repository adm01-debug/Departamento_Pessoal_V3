-- ============================================================================
-- Fecha a exposição de 2 RPC SECURITY DEFINER sem prova de autorização
-- ----------------------------------------------------------------------------
-- ACHADO (medido no canônico em 21/12/2026):
--   POST /rest/v1/rpc/tem_permissao com a chave pública → HTTP 200 (responde
--   sobre qualquer _user_id); POST /rest/v1/rpc/provisionar_holerite com id
--   inexistente → HTTP 204 (executa e é no-op). O gate
--   `scripts/audit-secdef-authz.mjs` acusa as duas no job
--   `Integridade do banco canônico (live)` da main, que está vermelho desde
--   21/12 por causa disso.
--
-- 1) public.tem_permissao(uuid, text, text) — nasceu na 20261219110000 sem
--    REVOKE/GRANT, então herdou o EXECUTE de PUBLIC (anon inclusive). É
--    primitivo de autorização (mesma categoria de has_role/is_admin, que já
--    estão em ALLOWLIST): quem chama passa o user_id; com EXECUTE para anon é
--    um oráculo de "o usuário X tem a permissão Y". Fecha com REVOKE de anon —
--    o front usa a rota/tela e as policies chamam com auth.uid(), as duas sob
--    o papel authenticated.
--
-- 2) public.provisionar_holerite(uuid) — nasceu na 20261218110000 sem
--    REVOKE/GRANT; o único chamador é o trigger calculate_provisao_do_holerite
--    (`trigger_provisao_holerite`) e o backfill da própria migration. Não é
--    RPC: fecha para anon e authenticated.
--
-- Sem mudança de corpo: o comportamento de dentro do banco é idêntico.
-- ============================================================================

-- 1) Primitivo de autorização: só sessão autenticada ou backend.
REVOKE ALL ON FUNCTION public.tem_permissao(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.tem_permissao(uuid, text, text) TO authenticated, service_role;

COMMENT ON FUNCTION public.tem_permissao(uuid, text, text) IS
  'Primitivo de autorização sobre public.permissions (mesma categoria de has_role/is_admin). Nao e RPC publica: EXECUTE revogado de anon em 20261221110000.';

-- 2) Rotina interna de provisionamento (CPC 25): só o gatilho e o backend.
REVOKE ALL ON FUNCTION public.provisionar_holerite(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provisionar_holerite(uuid) TO service_role;

COMMENT ON FUNCTION public.provisionar_holerite(uuid) IS
  'Provisão mensal de 13º/férias/encargos de UM holerite (CPC 25). Substitui o trigger quebrado de folhas_pagamento, que lia NEW.colaborador_id — coluna inexistente — e falhava em 100% das execuções. Rotina interna: EXECUTE revogado de anon/authenticated em 20261221110000 (só o gatilho e o backend a chamam).';
