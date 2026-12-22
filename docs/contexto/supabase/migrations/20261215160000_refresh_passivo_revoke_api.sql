-- =============================================================================
-- Gate "Integridade do banco canonico (live)" reprovava a main (e toda PR por
-- heranca) com:
--   ✖ public.refresh_passivo_trabalhista()  — executavel por: anon
--
-- A funcao nasceu SECURITY DEFINER em 20260725130000_p5_077 e, sem GRANT
-- explicito, herdou EXECUTE de PUBLIC — o PostgREST a expoe como RPC para
-- anon e authenticated, e ela atravessa o RLS para dar REFRESH MATERIALIZED
-- VIEW em quatro MVs de passivo trabalhista/ferias/13/FGTS.
--
-- Nao ha chamador legitimo pela API: o frontend nunca chama supabase.rpc desta
-- funcao (grep em src/, supabase/functions/, supabase/migrations/ e scripts/
-- so encontra a propria criacao e o comentario do cron). O unico consumidor
-- previsto e o pg_cron (refresh diario 23h BRT, secao 7 da migration original,
-- ainda comentado esperando validacao em staging).
--
-- Saida escolhida pelo script de auditoria: (2) REVOKE EXECUTE FROM anon,
-- authenticated. A funcao continua chamavel pelo pg_cron e por service_role,
-- que e como ela foi desenhada. Defesa em profundidade: o corpo tambem passa a
-- exigir is_admin(auth.uid()) quando ha sessao de usuario que nao seja
-- service_role — se um dia alguem reconceder o GRANT, a chamada nao vira um
-- refresh anonimo.
-- =============================================================================

-- audit-migration-style: allow-silent-drop reaproveita assinatura identica (RETURNS void, SECURITY DEFINER)

CREATE OR REPLACE FUNCTION public.refresh_passivo_trabalhista()
RETURNS void
LANGUAGE plpgsql
SET search_path = public
SECURITY DEFINER
AS $$
BEGIN
  -- Chamador com sessao de usuario (JWT) precisa ser admin. A sessao que importa
  -- e a do token (auth.role(): 'authenticated'/'anon'); pg_cron e service_role,
  -- que chamam sem token ou como service, seguem o caminho original.
  IF auth.uid() IS NOT NULL
     AND coalesce(auth.role(), 'authenticated') <> 'service_role'
     AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'refresh_passivo_trabalhista: apenas administradores'
      USING ERRCODE = '42501';
  END IF;

  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_saldo_ferias;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_provisao_13;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_fgts_passivo;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_passivo_trabalhista;
END;
$$;

COMMENT ON FUNCTION public.refresh_passivo_trabalhista IS
  'P5-077: Atualiza todas as MVs de passivo trabalhista. Agendar via pg_cron (diario as 23h BRT). Nao bloqueia leituras (CONCURRENTLY). Rotina interna: EXECUTE revogado de anon/authenticated em 20261215160000.';

REVOKE ALL ON FUNCTION public.refresh_passivo_trabalhista() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.refresh_passivo_trabalhista() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_passivo_trabalhista() TO service_role;
