-- Fecha o achado do gate "Integridade do banco canonico (live)" de 12/12/2026:
-- `public.fn_folha_itens_bloquear_pos_pagamento()` e SECURITY DEFINER e estava
-- executavel por `anon` (via grant implicito a PUBLIC), embora seja funcao de
-- TRIGGER: ninguem precisa chamar por RPC. Medido no canonico
-- frjbfeamybqsejlvmqbl, read-only, em 12/12/2026:
--
--   proacl = {postgres=X/postgres, service_role=X/postgres, dp_mcp_role=X/postgres}
--   has_function_privilege('anon', oid, 'EXECUTE') = true   <- PUBLIC
--   has_function_privilege('authenticated', oid, 'EXECUTE') = true
--
-- O `REVOKE ... FROM anon, authenticated` sozinho NAO resolve: o Postgres
-- concede EXECUTE a PUBLIC na criacao e o privilegio efetivo inclui PUBLIC
-- (mesma licao de 20260924230000_p0_secdef_revoke_public_grant.sql).
--
-- Sem risco funcional: TRIGGER executa a funcao no contexto do owner, nao
-- depende de grant de quem disparou o DML. O gatilho
-- trg_folha_itens_bloquear_pos_pagamento (tgenabled = 'O') continua ativo.
--
-- A fonte da funcao (20261209080000_folha_itens_bloquear_escrita_paga.sql) nao
-- e alterada: reescrever migration ja registrada no ledger nao muda o estado
-- de um banco existente. Idempotente: rodar duas vezes nao muda nada.

DO $guard$
BEGIN
  IF to_regprocedure('public.fn_folha_itens_bloquear_pos_pagamento()') IS NOT NULL THEN
    EXECUTE $sql$REVOKE EXECUTE ON FUNCTION public.fn_folha_itens_bloquear_pos_pagamento() FROM PUBLIC, anon, authenticated;$sql$;
  END IF;

  -- Mesmo defeito, segunda rotina de gatilho: 10 gatilhos trg_audit_delete_*
  -- (asos, beneficios, colaboradores, contas_bancarias, dependentes, despesas,
  -- documentos, ferias, folhas_pagamento, historico_rescisoes) e nenhum RPC.
  -- Medido no canonico em 12/12/2026 com has_function_privilege('anon', ...) =
  -- true. Revogar aqui nao afeta nenhum dos 10 gatilhos: a invocacao por gatilho
  -- nao checa privilegio de EXECUTE.
  IF to_regprocedure('public.audit_delete_operation()') IS NOT NULL THEN
    EXECUTE $sql$REVOKE EXECUTE ON FUNCTION public.audit_delete_operation() FROM PUBLIC, anon, authenticated;$sql$;
  END IF;
END $guard$;

COMMENT ON FUNCTION public.fn_folha_itens_bloquear_pos_pagamento() IS
  'Trigger de congelamento de folha_itens pos-pagamento. Uso interno: sem EXECUTE para PUBLIC/anon/authenticated desde 20261213100000.';

COMMENT ON FUNCTION public.audit_delete_operation() IS
  'Trigger de auditoria de DELETE (10 tabelas). Uso interno: sem EXECUTE para PUBLIC/anon/authenticated desde 20261213100000.';
