-- Etapa RLS-08 (follow-up) — 3 tabelas sem RLS ligado e sem REVOKE explícito,
-- que a varredura de 20261203250000_revoke_explicito_tabelas_sem_policy.sql
-- não cobriu (são mais antigas que ela — 20260724130000 e 20260815000000 —
-- então não é tabela nova escapando do processo, é lacuna da própria
-- varredura).
--
-- Sem ENABLE ROW LEVEL SECURITY nem GRANT/REVOKE explícito para
-- anon/authenticated, o privilégio de tabela fica implícito e herdado do
-- PUBLIC (mesmo raciocínio documentado em 20261203250000: "GRANT SELECT ON
-- ... TO PUBLIC faz has_table_privilege('authenticated', ...) virar true sem
-- concessão direta"). Medido estaticamente nesta auditoria — não foi
-- possível confirmar o grant vivo em produção (sem acesso de leitura ao
-- banco canônico nesta sessão), então o REVOKE explícito é aplicado por
-- precaução, seguindo exatamente o padrão já usado para as 8 tabelas de
-- 20261203250000.
--
-- As três só são lidas/escritas por função SECURITY DEFINER (purge/cron) ou
-- service_role, nunca pelo app:
--   - config_retencao / lgpd_purge_log: só por public.run_lgpd_purge() e a
--     função de purge legada (20260724130000_p3_065_lgpd_retencao_purge.sql),
--     ambas SECURITY DEFINER, chamadas só pela edge `limpeza` (service_role).
--     Zero referência em src/ ou em outra edge function.
--   - migration_naming_audit: zero referência em src/, scripts/ ou
--     supabase/functions/ — tabela de apoio de um protótipo (P1-023) que
--     nunca ganhou um escritor real (a função que a alimentaria,
--     _classify_migration_name, foi removida por órfã em
--     20261210050000_remove_funcoes_orfas_auditoria.sql).
--
-- NÃO liga FORCE ROW LEVEL SECURITY nem RLS: as funções SECURITY DEFINER são
-- a única via de escrita e passariam a ser bloqueadas também — mesma decisão
-- de 20261203250000. O gate que confere a checagem dentro dessas funções é o
-- scripts/audit-secdef-authz.mjs.
--
-- Idempotente: REVOKE é idempotente por natureza.

BEGIN;

DO $revoke_lacuna$
DECLARE
  tabelas text[] := ARRAY[
    'config_retencao',
    'lgpd_purge_log',
    'migration_naming_audit'
  ];
  t text;
BEGIN
  FOREACH t IN ARRAY tabelas LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);
    END IF;
  END LOOP;
END;
$revoke_lacuna$;

COMMIT;
