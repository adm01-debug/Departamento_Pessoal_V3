-- Achado de segurança (auditoria desta sessão, ao investigar por que
-- public.medidas_analytics_reincidencia estava fora do RPC_ALLOWLIST da
-- bridge): a função confere só o PAPEL do chamador (has_role admin/rh),
-- GLOBAL — public.has_role(uuid, app_role) não filtra por empresa_id (ver
-- corpo: "SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role
-- = _role"). Ela NUNCA confere se p_empresa_id pertence ao chamador.
--
-- Qualquer usuário com papel admin ou rh EM QUALQUER EMPRESA podia chamar
-- esta RPC com o empresa_id de QUALQUER OUTRA empresa e ler nome, setor,
-- gestor e histórico de medidas disciplinares (inclusive justa causa) de
-- colaboradores de uma empresa à qual não tem vínculo algum.
--
-- Mitigação acidental até agora: a função nunca entrou no RPC_ALLOWLIST do
-- external-db-bridge (supabase/functions/external-db-bridge/validation.ts),
-- então o caminho do frontend (supabase.rpc(...), que atravessa a bridge)
-- nunca conseguiu chamá-la -- é por isso que o audit-bridge-frontend-
-- contract.mjs a reporta como "fora da allowlist" e o recurso aparece
-- quebrado em produção (etapa do CI "Config de segurança"). Não é
-- proteção de propósito: é o mesmo bug de integração que deixou a análise
-- de reincidência sem funcionar, só que também sem o vazamento se
-- manifestar pela tela. Chamada direta via service_role (ou qualquer
-- caminho que não passe pela bridge) continuaria exposta.
--
-- Fix: adiciona a mesma guarda de tenant que o resto do sistema usa
-- (get_user_empresas(auth.uid())), igual ao padrão já aplicado em
-- enfileirar_esocial_medida_disciplinar (mesma área, mesmo autor
-- original). Nenhuma outra linha do corpo muda.
--
-- Fail-closed: se o bloco DO não puder aplicar, a migration aborta.

BEGIN;

CREATE OR REPLACE FUNCTION "public"."medidas_analytics_reincidencia"("p_empresa_id" "uuid", "p_data_inicio" "date", "p_data_fim" "date") RETURNS "jsonb"
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_result JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT (public.has_role(v_uid, 'admin'::app_role) OR public.has_role(v_uid, 'rh'::app_role)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF p_empresa_id IS NULL OR p_data_inicio IS NULL OR p_data_fim IS NULL THEN
    RAISE EXCEPTION 'invalid_arguments';
  END IF;

  -- Achado de segurança (dez/2026): has_role é global (sem empresa_id); sem
  -- esta linha, admin/rh de QUALQUER empresa lia reincidência de QUALQUER
  -- OUTRA empresa.
  IF p_empresa_id NOT IN (SELECT public.get_user_empresas(v_uid)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  WITH base AS (
    SELECT
      m.id,
      m.tipo,
      m.gravidade,
      m.data_ocorrencia::date AS data_ocorrencia,
      m.colaborador_id,
      c.nome_completo,
      COALESCE(NULLIF(TRIM(c.departamento), ''), 'Sem setor') AS setor,
      c.gestor_ferias_id,
      g.nome_completo AS gestor_nome
    FROM public.medidas_disciplinares m
    JOIN public.colaboradores c ON c.id = m.colaborador_id
    LEFT JOIN public.colaboradores g ON g.id = c.gestor_ferias_id
    WHERE m.empresa_id = p_empresa_id
      AND m.data_ocorrencia::date BETWEEN p_data_inicio AND p_data_fim
  ),
  por_colaborador AS (
    SELECT
      colaborador_id,
      nome_completo,
      setor,
      gestor_nome,
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE tipo = 'advertencia_verbal')::int  AS advertencia_verbal,
      COUNT(*) FILTER (WHERE tipo = 'advertencia_escrita')::int AS advertencia_escrita,
      COUNT(*) FILTER (WHERE tipo = 'suspensao')::int           AS suspensao,
      COUNT(*) FILTER (WHERE tipo = 'justa_causa')::int         AS justa_causa,
      COUNT(*) FILTER (WHERE gravidade = 'grave')::int          AS graves,
      MAX(data_ocorrencia)                                       AS ultima_ocorrencia,
      (COUNT(*) > 1)                                             AS reincidente
    FROM base
    GROUP BY colaborador_id, nome_completo, setor, gestor_nome
  ),
  por_setor AS (
    SELECT
      setor,
      COUNT(*)::int AS total,
      COUNT(DISTINCT colaborador_id)::int AS colaboradores_envolvidos,
      COUNT(DISTINCT colaborador_id) FILTER (
        WHERE colaborador_id IN (SELECT colaborador_id FROM por_colaborador WHERE reincidente)
      )::int AS reincidentes,
      COUNT(*) FILTER (WHERE tipo = 'suspensao')::int   AS suspensoes,
      COUNT(*) FILTER (WHERE tipo = 'justa_causa')::int AS justas_causas
    FROM base
    GROUP BY setor
  ),
  por_gestor AS (
    SELECT
      COALESCE(gestor_nome, 'Sem gestor') AS gestor_nome,
      COUNT(*)::int AS total,
      COUNT(DISTINCT colaborador_id)::int AS colaboradores_envolvidos,
      COUNT(DISTINCT colaborador_id) FILTER (
        WHERE colaborador_id IN (SELECT colaborador_id FROM por_colaborador WHERE reincidente)
      )::int AS reincidentes,
      COUNT(*) FILTER (WHERE tipo = 'suspensao')::int   AS suspensoes,
      COUNT(*) FILTER (WHERE tipo = 'justa_causa')::int AS justas_causas
    FROM base
    GROUP BY COALESCE(gestor_nome, 'Sem gestor')
  ),
  heatmap AS (
    SELECT
      to_char(date_trunc('month', data_ocorrencia), 'YYYY-MM') AS mes,
      tipo,
      COUNT(*)::int AS total
    FROM base
    GROUP BY 1, 2
  ),
  resumo AS (
    SELECT
      COUNT(*)::int                                                             AS total_medidas,
      COUNT(DISTINCT colaborador_id)::int                                       AS colaboradores_envolvidos,
      (SELECT COUNT(*) FROM por_colaborador WHERE reincidente)::int             AS colaboradores_reincidentes,
      COUNT(*) FILTER (WHERE tipo = 'suspensao')::int                           AS total_suspensoes,
      COUNT(*) FILTER (WHERE tipo = 'justa_causa')::int                         AS total_justas_causas
    FROM base
  )
  SELECT jsonb_build_object(
    'periodo',           jsonb_build_object('inicio', p_data_inicio, 'fim', p_data_fim),
    'resumo',            COALESCE((SELECT to_jsonb(r) FROM resumo r), '{}'::jsonb),
    'por_colaborador',   COALESCE((SELECT jsonb_agg(pc ORDER BY pc.total DESC, pc.nome_completo)
                                    FROM (SELECT * FROM por_colaborador) pc), '[]'::jsonb),
    'por_setor',         COALESCE((SELECT jsonb_agg(ps ORDER BY ps.total DESC)
                                    FROM (SELECT * FROM por_setor) ps), '[]'::jsonb),
    'por_gestor',        COALESCE((SELECT jsonb_agg(pg ORDER BY pg.total DESC)
                                    FROM (SELECT * FROM por_gestor) pg), '[]'::jsonb),
    'heatmap',           COALESCE((SELECT jsonb_agg(h ORDER BY h.mes, h.tipo)
                                    FROM (SELECT * FROM heatmap) h), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION "public"."medidas_analytics_reincidencia"("uuid", "date", "date") FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION "public"."medidas_analytics_reincidencia"("uuid", "date", "date") TO authenticated, service_role;

DO $check$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'medidas_analytics_reincidencia'
       AND pg_get_function_identity_arguments(p.oid) = 'p_empresa_id uuid, p_data_inicio date, p_data_fim date'
       AND p.prosrc ILIKE '%p_empresa_id NOT IN (SELECT public.get_user_empresas(v_uid))%'
  ) THEN
    RAISE EXCEPTION 'medidas_analytics_reincidencia: guarda de tenant nao aplicada';
  END IF;
END;
$check$;

COMMIT;
