-- Histórico de alertas de anomalia de acesso a PII (LGPD art. 37) por RPC.
--
-- POR QUE EXISTE (medido no canônico frjbfeamybqsejlvmqbl em 17/12/2026)
-- O cron `pii-access-anomaly-daily` (schedule `15 6 * * *`) chama
-- `fn_alert_pii_access_anomaly`, que persiste em `public.pii_access_alerts` as
-- janelas marcadas por `v_pii_access_suspeitos`. Estado real:
--   - `pii_access_alerts`: 7 linhas, janelas de 18/11/2026 a 19/11/2026;
--   - `pii_access_alerts`: RLS ligada e **zero policies** -> nenhum papel da
--     aplicação (anon/authenticated) consegue ler uma linha sequer;
--   - a tabela está na `TABLE_DENYLIST` do gateway genérico
--     (`supabase/functions/external-db-bridge/validation.ts:85`), logo
--     `.from('pii_access_alerts')` nem sequer é opção no front;
--   - `select count(*) from v_pii_access_suspeitos` -> **0** hoje: a view só
--     enxerga a janela viva.
-- Resultado: a aba de LGPD (`src/components/lgpd/TrilhaAcessoPiiTab.tsx`) lê
-- apenas a view e por isso não mostra alerta nenhum, enquanto os 7 alertas de
-- novembro continuam gravados e inacessíveis. O controle roda, gera evidência
-- e ninguém consegue ver — para o encarregado de dados é pior que não ter
-- alerta: a tela afirma silenciosamente que está tudo em ordem.
--
-- AUTORIZAÇÃO
-- Repete a mesma regra de `admin_list_pii_access`
-- (20261206050000_admin_list_pii_access.sql), que por sua vez replica a policy
-- `pii_access_logs_select_admin`: admin global OU gestor do tenant. Como é
-- SECURITY DEFINER, a checagem acontece aqui dentro e levanta 42501 em vez de
-- devolver lista vazia — "nenhum alerta" e "você não pode ver" são respostas
-- diferentes.
--
-- Nenhum DROP, nenhuma policy alterada, nenhuma tabela sai da denylist: só
-- cria a função e concede EXECUTE a `authenticated`.

CREATE OR REPLACE FUNCTION public.admin_list_pii_alerts(
  _empresa_id uuid,
  _dias integer DEFAULT 90,
  _limite integer DEFAULT 200
)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  empresa_id uuid,
  tabela text,
  acao text,
  janela timestamptz,
  total_registros bigint,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_dias integer := LEAST(GREATEST(COALESCE(_dias, 90), 1), 365);
  v_limite integer := LEAST(GREATEST(COALESCE(_limite, 200), 1), 1000);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = '42501';
  END IF;

  IF _empresa_id IS NULL THEN
    RAISE EXCEPTION 'TENANT_REQUIRED' USING ERRCODE = '22023';
  END IF;

  IF NOT (
    public.has_role(v_uid, 'admin'::app_role)
    OR public.user_can_manage_tenant_storage(v_uid, _empresa_id)
  ) THEN
    RAISE EXCEPTION 'TENANT_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    a.id,
    a.user_id,
    a.empresa_id,
    a.tabela,
    a.acao,
    a.janela,
    a.total_registros,
    a.created_at
  FROM public.pii_access_alerts AS a
  WHERE a.empresa_id = _empresa_id
    AND a.janela >= now() - make_interval(days => v_dias)
  ORDER BY a.janela DESC
  LIMIT v_limite;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_pii_alerts(uuid, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_list_pii_alerts(uuid, integer, integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_list_pii_alerts(uuid, integer, integer) TO authenticated;

COMMENT ON FUNCTION public.admin_list_pii_alerts(uuid, integer, integer) IS
  'Historico de alertas de anomalia de acesso a PII (pii_access_alerts, gravada pelo cron pii-access-anomaly-daily). Autorizacao igual a admin_list_pii_access: admin global ou gestor do tenant; nega com 42501 em vez de lista vazia.';
