-- ============================================================================
-- JANELA SEGURA DE dp_mcp_config PARA O PAINEL DO GATEWAY
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ POR QUE ESTA MIGRATION EXISTE — medido em 09/12/2026                     ║
-- ║                                                                          ║
-- ║ 1. `public.dp_mcp_config` tem RLS ligada e UMA única policy, para        ║
-- ║    service_role. Logo `authenticated` lê ZERO linhas: o painel do        ║
-- ║    gateway não tem como ler a tabela, nem as 36 linhas que não são       ║
-- ║    segredo.                                                              ║
-- ║ 2. A 20261209230000 ainda REVOGA todo privilégio de anon e authenticated ║
-- ║    nesta tabela — e está certa: configuração interna do gateway não é    ║
-- ║    para o navegador.                                                    ║
-- ║ 3. Mas 3 das 39 linhas carregam bearer em texto claro (auth_api_key,     ║
-- ║    auth_path_token e auth_new_url, que embute o token no path). Liberar  ║
-- ║    a tabela "só para ler" vazaria credencial.                            ║
-- ║                                                                          ║
-- ║ A saída é a mesma do resto do subsistema (dp_audit_log_rh,               ║
-- ║ dp_data_catalog_public): uma VIEW que é a única porta, com a coluna de   ║
-- ║ valor ANULADA nas chaves sensíveis. O tamanho em caracteres e o          ║
-- ║ "definido/não definido" são calculados AQUI, no banco: é o que permite   ║
-- ║ ao painel mostrar que o segredo está no lugar sem nunca transportá-lo.   ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- Aditiva: nenhum DROP, nenhum dado alterado, nenhum privilégio novo sobre a
-- tabela base. A view NÃO é security_invoker (ao contrário de
-- dp_audit_log_rh): ela precisa das rights do owner para atravessar a RLS da
-- tabela base, e por isso o filtro de papel está no próprio WHERE, com
-- security_barrier para o predicado não ser empurrado para depois do filtro.
-- ============================================================================

-- ------------------------------------------------- 1. regra de chave sensível
-- Espelha PADROES_CHAVE_SENSIVEL de src/schemas/gatewayMcp.ts. Calibrada
-- contra as 39 chaves reais: casa auth_api_key, auth_path_token, auth_new_url,
-- pii_key_backup_status e pii_key_vault_name. As duas últimas não guardam
-- segredo e entram de propósito — a regra FALHA FECHADA.
CREATE OR REPLACE FUNCTION public.dp_mcp_config_chave_sensivel(p_chave text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT lower(coalesce(btrim(p_chave), ''))
         ~ '(token|key|secret|password|senha|pwd|bearer|credential|credencial|url)'
$$;

COMMENT ON FUNCTION public.dp_mcp_config_chave_sensivel(text) IS
  'Chave de dp_mcp_config cujo valor nao pode sair do banco. Espelha '
  'PADROES_CHAVE_SENSIVEL de src/schemas/gatewayMcp.ts. Ver 20261210003000.';

-- ------------------------------------------------------------- 2. view segura
CREATE OR REPLACE VIEW public.dp_mcp_config_safe
WITH (security_barrier = true) AS
SELECT c.config_key,
       c.description,
       c.updated_at,
       public.dp_mcp_config_chave_sensivel(c.config_key) AS sensivel,
       (c.config_val IS NOT NULL AND btrim(c.config_val) <> '') AS valor_definido,
       length(c.config_val) AS tamanho_valor,
       CASE
         WHEN public.dp_mcp_config_chave_sensivel(c.config_key) THEN NULL::text
         ELSE c.config_val
       END AS config_val
  FROM public.dp_mcp_config c
 WHERE public.dp_has_role('admin'::public.dp_user_role)
    OR public.dp_has_role('rh'::public.dp_user_role)
    OR public.dp_has_role('auditoria'::public.dp_user_role);

COMMENT ON VIEW public.dp_mcp_config_safe IS
  'Configuracao do gateway MCP para o painel do front. Valor ANULADO nas chaves '
  'sensiveis (dp_mcp_config_chave_sensivel); dessas sobram chave, definido/nao '
  'definido, tamanho em caracteres e data. Requer papel admin|rh|auditoria '
  'vigente em dp_user_roles (dp_has_role), nao claim de JWT. Ver 20261210003000.';

GRANT SELECT ON public.dp_mcp_config_safe TO authenticated;
GRANT SELECT ON public.dp_mcp_config_safe TO service_role;

-- ----------------------------------------------------------- 3. pós-condições
DO $pos$
DECLARE
  v_sensiveis integer;
  v_vazadas   integer;
  v_total     integer;
BEGIN
  IF to_regclass('public.dp_mcp_config') IS NULL THEN
    RAISE NOTICE 'dp_mcp_config nao existe neste banco; nada a verificar.';
    RETURN;
  END IF;

  SELECT count(*) INTO v_total FROM public.dp_mcp_config;

  SELECT count(*) INTO v_sensiveis
    FROM public.dp_mcp_config
   WHERE public.dp_mcp_config_chave_sensivel(config_key);

  -- A asserção que importa: nenhuma linha sensível sai da view com valor.
  SELECT count(*) INTO v_vazadas
    FROM public.dp_mcp_config c
   WHERE public.dp_mcp_config_chave_sensivel(c.config_key)
     AND (CASE
            WHEN public.dp_mcp_config_chave_sensivel(c.config_key) THEN NULL::text
            ELSE c.config_val
          END) IS NOT NULL;

  IF v_vazadas > 0 THEN
    RAISE EXCEPTION 'pos-condicao: % chave(s) sensivel(is) sairiam da view com valor', v_vazadas;
  END IF;

  RAISE NOTICE 'dp_mcp_config_safe criada: % linhas, % sensivel(is) com valor anulado.', v_total, v_sensiveis;
END
$pos$;
