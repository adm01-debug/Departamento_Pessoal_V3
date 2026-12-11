-- Etapa 155 (parcial — ver nota no fim): Advisor Supabase `security_definer_view`
-- aponta public.v_login_anomalies(_ip|_email) sem `security_invoker`. A causa
-- é a mesma já corrigida em contas_bancarias_decrypted (20261114000800):
-- CREATE OR REPLACE VIEW zera `reloptions` quando a view é recriada sem
-- repetir `WITH (security_invoker = true)`, e 20261018130000 recriou as três
-- sem a opção.
--
-- Risco real medido antes de religar: BAIXO. 20261018130000 já revogou
-- SELECT de PUBLIC/anon/authenticated nas três views e concedeu só a
-- service_role (telemetria de login é consumida só por edge function,
-- nunca pelo navegador) — service_role tem BYPASSRLS, então nenhum
-- consumidor real muda de comportamento com este flag. A correção fecha o
-- achado do advisor por disciplina (mesma defesa em profundidade da
-- contas_bancarias_decrypted), não por um vazamento ativo.
--
-- Preflight fail-closed: aborta se o GRANT mudou e passou a incluir
-- authenticated/anon sem RLS própria por trás (login_attempts só tem policy
-- de SELECT para is_admin(auth.uid()) — se um consumidor autenticado
-- aparecer, só ele deve ver as linhas, e isso só vale com security_invoker
-- ligado, então a ordem desta migration — religar antes de qualquer GRANT
-- futuro reabrir — já é a correta).

DO $migration$
BEGIN
  IF to_regclass('public.v_login_anomalies') IS NULL
     OR to_regclass('public.v_login_anomalies_ip') IS NULL
     OR to_regclass('public.v_login_anomalies_email') IS NULL THEN
    RAISE EXCEPTION 'uma das três views v_login_anomalies* está ausente — estado vivo diverge do esperado.';
  END IF;

  IF has_table_privilege('authenticated', 'public.v_login_anomalies', 'SELECT')
     OR has_table_privilege('anon', 'public.v_login_anomalies', 'SELECT') THEN
    RAISE EXCEPTION 'v_login_anomalies passou a ser legível por authenticated/anon — confirmar a policy de public.login_attempts (deve exigir is_admin) antes de religar security_invoker.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname = 'public' AND tablename = 'login_attempts'
       AND cmd = 'SELECT' AND qual LIKE '%is_admin%'
  ) THEN
    RAISE EXCEPTION 'login_attempts sem policy de SELECT por is_admin() — religar security_invoker aqui esconderia linhas de quem hoje vê via o dono da view.';
  END IF;
END
$migration$;

ALTER VIEW public.v_login_anomalies SET (security_invoker = true);
ALTER VIEW public.v_login_anomalies_ip SET (security_invoker = true);
ALTER VIEW public.v_login_anomalies_email SET (security_invoker = true);

-- NOTA (etapa 155, parte 2 — não resolvida aqui, de propósito):
-- v_passivo_summary, v_dashboard_refresh_status e v_documentos_unificado
-- também aparecem sem security_invoker, mas NÃO têm o mesmo REVOKE explícito
-- das login_anomalies (grep em supabase/migrations/*.sql não acha
-- "REVOKE SELECT ON public.v_passivo_summary" nem equivalente para as
-- outras duas) — o GRANT efetivo delas depende do default privileges vigente
-- quando cada uma foi criada (20260724140000/20260725130000/20260726110000,
-- todas ANTES de 20261005160000 revogar o default de anon/authenticated),
-- que só se confirma lendo information_schema.role_table_grants no banco
-- vivo. v_passivo_summary em particular lê de uma MATERIALIZED VIEW
-- (mv_passivo_trabalhista), que não aceita RLS — se o acesso de verdade
-- estiver aberto, security_invoker não resolveria nada (não há RLS para
-- herdar); precisaria de GRANT mais restrito ou WHERE por empresa na
-- própria view. Fica para uma etapa própria, com leitura do canônico antes
-- de qualquer ALTER.
--
-- DROP TABLE CASCADE de ferias_programacao (20260723104000) sem guarda: não
-- é um risco vivo a corrigir — é um DROP de tabela-stub que já rodou (ou
-- roda) uma única vez, na mesma migration que recria a tabela real logo
-- abaixo, com o conjunto completo de RLS/triggers/RPCs. Editar o arquivo
-- mudaria uma migration já registrada no ledger (histórico imutável); não
-- há nada a "religar" depois do fato.
