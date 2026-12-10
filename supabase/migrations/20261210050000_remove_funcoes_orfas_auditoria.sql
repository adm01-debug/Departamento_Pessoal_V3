-- Auditoria estática de funções SQL sem chamador (pedido do dono: "nenhuma
-- função ou tabela órfã"). As 7 abaixo não têm NENHUM chamador real — zero
-- supabase.rpc() no frontend, zero trigger/função/migration, zero
-- cron.schedule, zero allowlist do external-db-bridge. Cada uma foi
-- confirmada por grep -rniw em src/, scripts/, supabase/functions/ e
-- supabase/migrations/*.sql, descontando a própria migration de criação.
-- Nenhuma é "ponto de extensão" anunciado (isso teria comentário dizendo
-- "ativar depois" e ficaria em migration separada — ver
-- refresh_passivo_trabalhista, tratada em outra migration por ser esse caso).
--
-- 1-2. cleanup_expired_login_attempts / cleanup_old_login_attempts
--      (20260719180000/20260719160000): nasceram duplicando a limpeza de
--      login_attempts que public.enforce_log_retention() já fazia desde
--      12/07 (uma semana antes), agendada via cron.schedule
--      'lovable-log-retention' e mantida em 20261014120000/20261126150000.
--      Nunca tiveram motivo para ser chamadas.
-- 3. cleanup_expired_rate_limit_logs (20260719180000): comentário próprio
--      dizia "should be called via pg_cron" (nunca cumprido); o expurgo de
--      rate_limit_logs foi resolvido 9 dias depois pelo mecanismo genérico
--      lgpd_retencao_logs + run_lgpd_purge (20260728180353), via edge
--      `limpeza`. Agendá-la agora duplicaria essa retenção já ativa.
-- 4. _classify_migration_name (20260815000000, P1-023): protótipo para
--      popular migration_naming_audit, nunca chamada por nada — a auditoria
--      de naming de migrations foi implementada de fato em JS
--      (scripts/db/classify-migration-drift.mjs), sem depender do banco.
-- 5-6. documento_listar / documento_registrar (20260726110000, P2-037):
--      consolidação que nunca teve um primeiro chamador no frontend
--      (src/services/documentoService.ts usa .from('documentos') direto) e
--      nem chegou a entrar no allowlist do gateway. O padrão que vingou foi
--      função específica por contexto já integrada ponta a ponta (ex.
--      admissao_anexar_documento_rh, chamada em
--      ArquivosAdmissaoLista.tsx:171 e presente no allowlist).
-- 7. reset_account_lockout (20260719192000): opera em login_attempts, design
--      de lockout v1 substituído por login_lockouts (20260912142506).
--      Hoje o desbloqueio manual é UPDATE direto em login_lockouts
--      (supabase/functions/admin-usuarios/index.ts, ação "desbloquear").
--      Chamá-la hoje limparia a tabela errada — está semanticamente quebrada
--      para o design atual, não só sem uso.
--
-- Fail-closed: se o bloco DO não puder aplicar, a migration aborta.

BEGIN;

DO $remove_orfas$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'cleanup_expired_login_attempts'
  ) THEN
    DROP FUNCTION public.cleanup_expired_login_attempts();
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'cleanup_old_login_attempts'
  ) THEN
    DROP FUNCTION public.cleanup_old_login_attempts();
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'cleanup_expired_rate_limit_logs'
  ) THEN
    DROP FUNCTION public.cleanup_expired_rate_limit_logs();
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = '_classify_migration_name'
  ) THEN
    DROP FUNCTION public._classify_migration_name(TEXT);
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'documento_listar'
  ) THEN
    DROP FUNCTION public.documento_listar(UUID, TEXT, TEXT, TEXT);
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'documento_registrar'
  ) THEN
    DROP FUNCTION public.documento_registrar(TEXT, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT);
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'reset_account_lockout'
  ) THEN
    DROP FUNCTION public.reset_account_lockout(TEXT);
  END IF;
END;
$remove_orfas$;

COMMIT;
