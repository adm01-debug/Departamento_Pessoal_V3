-- =============================================================================
-- Versiona as 9 funções órfãs + 2 triggers + 1 event trigger de medidas
-- disciplinares, rate-limit de ciência, retenção de férias e RLS automática
-- =============================================================================
--
-- CONTEXTO: estas rotinas existem no canônico (frjbfeamybqsejlvmqbl) e NENHUMA
-- migration do repositório as cria. Entraram por aplicação manual/migrate-helper
-- e só constam nos dumps versionados em supabase/baseline|rebaseline. As
-- migrations que mexem nelas hoje (20260728202022, 20260731151103,
-- 20260924220000/230000, 20261013150000, 20261014120000) são todas REVOKE/GRANT
-- ou agendamento de cron guardados por `to_regprocedure(...) IS NOT NULL`: num
-- replay sequencial (banco zerado + migrations em ordem) elas pulam em silêncio
-- e o banco nasce sem nenhuma destas rotinas. Mesmo padrão e mesma solução de
-- 20260912140000_replay_backfill_canonical_routines.sql.
--
-- PROCEDÊNCIA DE CADA CORPO (o que foi pedido no relatório). Nenhuma definição
-- foi inventada: as 9 funções e os 2 CREATE TRIGGER vêm do dump versionado do
-- canônico, citado com arquivo:linha. A única peça montada a partir do contrato
-- observável é o event trigger de rls_auto_enable, pelo motivo abaixo.
--
--   FONTE 1 — dump do canônico, corpo copiado literalmente de
--   supabase/baseline/20260831_canonical/canonical_schema.sql
--   (os 9 corpos são byte-a-byte idênticos à segunda cópia versionada,
--    supabase/rebaseline/20260831_corrected_public.sql — a única diferença
--    entre os dois dumps é `CREATE FUNCTION` vs `CREATE OR REPLACE FUNCTION`):
--     - aplicar_medida_folha_ponto(uuid) -> jsonb .............. :555-698
--     - check_ciencia_rate_limit(text,text,int,int) -> boolean .. :1276-1305
--     - cleanup_ciencia_rate_limits() -> void .................. :1540-1548
--     - enfileirar_esocial_medida_disciplinar(uuid) -> jsonb .... :3127-3210
--     - medidas_analytics_reincidencia(uuid,date,date) -> jsonb . :6522-6634
--     - purgar_ferias_reconciliacao_logs_antigos() -> integer ... :7736-7748
--     - rls_auto_enable() -> event_trigger ..................... :8672-8698
--     - trg_medida_aplicada_integrar() -> trigger .............. :9884-9907
--     - trg_medida_esocial_on_aplicada() -> trigger ............ :9989-10001
--     - TRIGGER trg_medida_aplicada_integrar .................. :24935
--     - TRIGGER trg_medida_esocial_aplicada ................... :24947
--     - COMMENT ON FUNCTION rls_auto_enable() ................. :8704-8708
--     - ACL de cada função (REVOKE/GRANT) ..................... :32350-34202
--
--   FONTE 2 — contrato observável, por ausência de fonte no repositório:
--     - EVENT TRIGGER de rls_auto_enable(). O dump do canônico foi tirado com
--       escopo `--schema=public` e event trigger é objeto global, então o
--       CREATE EVENT TRIGGER não está em nenhum arquivo do repositório
--       (`grep -rn "EVENT TRIGGER" supabase/ docs/` só acha o CREATE FUNCTION).
--       O contrato foi reconstruído de três evidências: (a) a função retorna
--       `event_trigger`; (b) o corpo chama pg_event_trigger_ddl_commands() e
--       filtra command_tag IN ('CREATE TABLE','CREATE TABLE AS','SELECT INTO'),
--       que só é legível em `ddl_command_end`; (c) o COMMENT canônico
--       (canonical_schema.sql:8704) diz "ativa RLS em toda CREATE TABLE no
--       schema public". Daí: ON ddl_command_end WHEN TAG IN (as 3 do corpo).
--       O nome do event trigger vivo no canônico é desconhecido, por isso o
--       bloco DO procura por `evtfoid` (a função), não por nome: no canônico
--       nada é criado, e em banco novo nasce um chamado `rls_auto_enable`.
--
-- O QUE ESTE ARQUIVO NÃO FAZ:
--   - NÃO versiona pgaudit_ddl_command_end nem pgaudit_sql_drop: vêm da
--     extensão pgaudit, não são DDL deste repositório.
--   - NÃO versiona mcp_query_sql(): é o gateway MCP (SECURITY DEFINER com SQL
--     arbitrário) e a definição exata NÃO está no repositório — em
--     canonical_schema.sql só existe o nome na ACL, sem CREATE FUNCTION, e
--     supabase/baseline/20260924/functions.json só lista nome/tipo/retorno.
--     Reescrevê-la "pelo contrato observável" seria inventar um executor de SQL
--     arbitrário com os GRANTs dele. Fica fora até alguém versionar o corpo.
--   - NÃO dropa tabela, coluna, policy ou dado, e não insere nenhum dado de
--     negócio. Forward-only.
--   - NÃO conserta sozinha a asserção 4 de
--     20261209220000_revoke_truncate_anon_authenticated.verify.sql ("0 tabelas
--     de public sem RLS"). Event trigger só dispara em DDL POSTERIOR à sua
--     criação: as tabelas criadas pelas migrations anteriores a esta (é o caso
--     de medidas_ciencia_tokens, citada lá) continuam nascendo sem RLS no
--     replay. Esta migration entrega a peça que faltava — a função e o event
--     trigger versionados, na posição que o sidecar de 20261209220000 pede
--     (antes dele) — mas fechar aquela asserção num banco reconstruído exige
--     o event trigger criado no INÍCIO do replay, não em 20261209200000.
--     Fora de escopo aqui; anotado para quem montar o lote.
--
-- DEPENDÊNCIA CONHECIDA E NÃO RESOLVIDA AQUI: o corpo canônico de
-- aplicar_medida_folha_ponto lê `medidas_disciplinares.data_inicio_efeito`
-- (COALESCE com data_ocorrencia). Essa coluna existe no canônico
-- (canonical_schema.sql:6188) mas NENHUMA migration deste repositório a cria —
-- `grep -rn data_inicio_efeito supabase/migrations/` não acha nada. Em banco
-- novo a função nasce, porém a chamada só funciona depois que a migration da
-- coluna entrar no lote. Por isso o sidecar NÃO asserta a coluna: ele asserta o
-- que esta migration entrega (assinaturas, triggers, event trigger e ACL).
--
-- check_function_bodies=off pelo mesmo motivo de 20260912140000: alguns corpos
-- referenciam objetos que só existem no canônico (data_inicio_efeito, enums
-- tipo_afastamento/tipo_desligamento/status_afastamento, colaboradores.departamento).
-- Os corpos já são os validados em produção.
SET check_function_bodies = off;

-- canonical_schema.sql:1276-1305 — rate-limit por IP das RPCs públicas de ciência.
CREATE OR REPLACE FUNCTION "public"."check_ciencia_rate_limit"("p_rpc_name" "text", "p_identifier" "text" DEFAULT NULL::"text", "p_max_requests" integer DEFAULT 30, "p_window_minutes" integer DEFAULT 10) RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_ip INET;
  v_count INT;
BEGIN
  BEGIN
    v_ip := COALESCE(
      NULLIF(current_setting('request.headers', true)::json->>'x-forwarded-for', ''),
      NULLIF(current_setting('request.headers', true)::json->>'cf-connecting-ip', ''),
      '0.0.0.0'
    )::INET;
  EXCEPTION WHEN OTHERS THEN
    v_ip := '0.0.0.0'::INET;
  END;

  SELECT COUNT(*) INTO v_count
  FROM public.ciencia_rate_limits
  WHERE ip_address = v_ip
    AND rpc_name = p_rpc_name
    AND created_at > now() - (p_window_minutes || ' minutes')::INTERVAL;

  INSERT INTO public.ciencia_rate_limits (ip_address, rpc_name, identifier, success)
  VALUES (v_ip, p_rpc_name, p_identifier, v_count < p_max_requests);

  RETURN v_count < p_max_requests;
END;
$$;

-- canonical_schema.sql:1540-1548 — purga diária (cron 'cleanup-ciencia-rate-limits', 20261014120000:330).
CREATE OR REPLACE FUNCTION "public"."cleanup_ciencia_rate_limits"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  DELETE FROM public.ciencia_rate_limits
  WHERE created_at < now() - INTERVAL '24 hours';
END;
$$;

-- canonical_schema.sql:7736-7748 — retenção 90d (cron 'purgar_ferias_reconciliacao_logs_diario', 20261014120000:342).
CREATE OR REPLACE FUNCTION "public"."purgar_ferias_reconciliacao_logs_antigos"() RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_deleted integer;
BEGIN
  DELETE FROM public.ferias_reconciliacao_logs
  WHERE executado_em < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

-- canonical_schema.sql:555-698 — suspensão (teto 30 dias, Art. 474 CLT) ou justa causa + fila de desconto em folha. Chamada pelo front em src/services/medidasDisciplinaresService.ts:241 e allowlistada no gateway (supabase/functions/external-db-bridge/validation.ts:168); o front consome o retorno como opaco, então o shape canônico é preservado.
CREATE OR REPLACE FUNCTION "public"."aplicar_medida_folha_ponto"("p_medida_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_medida        RECORD;
  v_colab         RECORD;
  v_data_fim      DATE;
  v_afast_id      UUID;
  v_deslig_id     UUID;
  v_rubrica_id    UUID;
  v_valor_dia     NUMERIC(12,2);
  v_valor_desc    NUMERIC(12,2);
  v_competencia   TEXT;
  v_result        JSONB := '{}'::jsonb;
BEGIN
  SELECT * INTO v_medida FROM public.medidas_disciplinares WHERE id = p_medida_id;
  IF v_medida.id IS NULL THEN
    RAISE EXCEPTION 'medida_nao_encontrada';
  END IF;

  IF v_medida.status_workflow <> 'aplicada' THEN
    RAISE EXCEPTION 'medida_nao_aplicada';
  END IF;

  -- Tenant guard
  IF NOT (v_medida.empresa_id = ANY (SELECT get_user_empresas(auth.uid())))
     AND NOT (auth.role() = 'service_role') THEN
    RAISE EXCEPTION 'sem_permissao';
  END IF;

  SELECT * INTO v_colab FROM public.colaboradores WHERE id = v_medida.colaborador_id;

  -- SUSPENSÃO
  IF v_medida.tipo = 'suspensao' THEN
    IF COALESCE(v_medida.dias_suspensao,0) <= 0 THEN
      RAISE EXCEPTION 'dias_suspensao_invalidos';
    END IF;
    IF COALESCE(v_medida.dias_suspensao,0) > 30 THEN
      RAISE EXCEPTION 'dias_suspensao_excede_clt'; -- Art. 474 CLT
    END IF;

    v_data_fim := COALESCE(v_medida.data_inicio_efeito, v_medida.data_ocorrencia)
                  + (v_medida.dias_suspensao - 1);

    -- Evita duplicidade
    SELECT ref_id INTO v_afast_id
    FROM public.medidas_disciplinares_integracao
    WHERE medida_id = p_medida_id AND tipo_integracao = 'afastamento' AND status = 'aplicado'
    LIMIT 1;

    IF v_afast_id IS NULL THEN
      INSERT INTO public.afastamentos (
        colaborador_id, empresa_id, tipo, data_inicio, data_fim_prevista,
        dias_empresa, status, observacoes, created_by
      ) VALUES (
        v_medida.colaborador_id, v_medida.empresa_id, 'suspensao_disciplinar'::tipo_afastamento,
        COALESCE(v_medida.data_inicio_efeito, v_medida.data_ocorrencia), v_data_fim,
        v_medida.dias_suspensao, 'ativo'::status_afastamento,
        'Gerado automaticamente pela medida disciplinar ' || p_medida_id::text,
        auth.uid()
      )
      RETURNING id INTO v_afast_id;

      INSERT INTO public.medidas_disciplinares_integracao (
        medida_id, empresa_id, colaborador_id, tipo_integracao, ref_id, dias, status, detalhes
      ) VALUES (
        p_medida_id, v_medida.empresa_id, v_medida.colaborador_id,
        'afastamento', v_afast_id, v_medida.dias_suspensao, 'aplicado',
        jsonb_build_object('data_inicio', COALESCE(v_medida.data_inicio_efeito, v_medida.data_ocorrencia),
                           'data_fim', v_data_fim)
      );
    END IF;

    -- Desconto proporcional em folha (fila para próxima competência)
    v_rubrica_id := public.garantir_rubrica_suspensao(v_medida.empresa_id);
    v_valor_dia  := COALESCE(v_colab.salario_base, 0) / 30.0;
    v_valor_desc := ROUND(v_valor_dia * v_medida.dias_suspensao, 2);
    v_competencia := to_char(COALESCE(v_medida.data_inicio_efeito, v_medida.data_ocorrencia), 'YYYY-MM');

    IF NOT EXISTS (
      SELECT 1 FROM public.medidas_disciplinares_integracao
      WHERE medida_id = p_medida_id
        AND tipo_integracao IN ('lancamento_folha_pendente','lancamento_folha_aplicado')
    ) THEN
      INSERT INTO public.medidas_disciplinares_integracao (
        medida_id, empresa_id, colaborador_id, tipo_integracao,
        competencia, valor, dias, status, detalhes
      ) VALUES (
        p_medida_id, v_medida.empresa_id, v_medida.colaborador_id,
        'lancamento_folha_pendente', v_competencia, v_valor_desc, v_medida.dias_suspensao,
        'pendente',
        jsonb_build_object('rubrica_id', v_rubrica_id, 'rubrica_codigo', 'DESC_SUSP',
                           'valor_dia', v_valor_dia, 'salario_base', COALESCE(v_colab.salario_base,0))
      );
    END IF;

    v_result := jsonb_build_object(
      'tipo', 'suspensao',
      'afastamento_id', v_afast_id,
      'competencia', v_competencia,
      'valor_desconto', v_valor_desc,
      'dias', v_medida.dias_suspensao
    );

  -- JUSTA CAUSA
  ELSIF v_medida.tipo IN ('justa_causa','demissao_justa_causa') THEN
    SELECT ref_id INTO v_deslig_id
    FROM public.medidas_disciplinares_integracao
    WHERE medida_id = p_medida_id AND tipo_integracao = 'desligamento' AND status = 'aplicado'
    LIMIT 1;

    IF v_deslig_id IS NULL THEN
      INSERT INTO public.desligamentos (
        colaborador_id, tipo, data_desligamento, motivo, status, salario_base
      ) VALUES (
        v_medida.colaborador_id, 'justa_causa'::tipo_desligamento,
        COALESCE(v_medida.data_inicio_efeito, v_medida.data_ocorrencia),
        'Justa causa aplicada via medida disciplinar ' || p_medida_id::text ||
          coalesce(' — Art. CLT: ' || v_medida.artigo_clt, ''),
        'em_andamento', COALESCE(v_colab.salario_base, 0)
      )
      RETURNING id INTO v_deslig_id;

      INSERT INTO public.medidas_disciplinares_integracao (
        medida_id, empresa_id, colaborador_id, tipo_integracao, ref_id, status, detalhes
      ) VALUES (
        p_medida_id, v_medida.empresa_id, v_medida.colaborador_id,
        'desligamento', v_deslig_id, 'aplicado',
        jsonb_build_object('data', COALESCE(v_medida.data_inicio_efeito, v_medida.data_ocorrencia),
                           'artigo_clt', v_medida.artigo_clt)
      );
    END IF;

    v_result := jsonb_build_object('tipo', 'justa_causa', 'desligamento_id', v_deslig_id);

  ELSE
    -- Advertência ou similar: nada a integrar
    v_result := jsonb_build_object('tipo', v_medida.tipo, 'integracao', 'nao_aplicavel');
  END IF;

  RETURN v_result;
END;
$$;

-- canonical_schema.sql:3127-3210 — evento eSocial S-2299 (justa causa) / S-2206 (suspensão), idempotente por (empresa_id, tipo_evento, dados->>'medida_id').
CREATE OR REPLACE FUNCTION "public"."enfileirar_esocial_medida_disciplinar"("p_medida_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_medida record;
  v_colab record;
  v_evento_id uuid;
  v_tipo_evento text;
  v_dados jsonb;
  v_competencia text;
BEGIN
  SELECT * INTO v_medida FROM medidas_disciplinares WHERE id = p_medida_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'erro', 'medida_nao_encontrada');
  END IF;

  -- Autorização por tenant
  IF v_medida.empresa_id IS NULL OR v_medida.empresa_id NOT IN (SELECT get_user_empresas(auth.uid())) THEN
    -- permitir trigger interna (auth.uid() null)
    IF auth.uid() IS NOT NULL THEN
      RETURN jsonb_build_object('ok', false, 'erro', 'sem_permissao');
    END IF;
  END IF;

  SELECT id, nome, cpf, matricula, cargo, salario_base
    INTO v_colab
  FROM colaboradores WHERE id = v_medida.colaborador_id;

  v_competencia := to_char(coalesce(v_medida.data_ocorrencia, current_date), 'YYYY-MM');

  IF v_medida.tipo = 'justa_causa' THEN
    v_tipo_evento := 'S-2299';
    v_dados := jsonb_build_object(
      'medida_id', v_medida.id,
      'colaborador', jsonb_build_object(
        'id', v_colab.id, 'nome', v_colab.nome, 'cpf', v_colab.cpf, 'matricula', v_colab.matricula
      ),
      'desligamento', jsonb_build_object(
        'motivo', 'justa_causa',
        'artigo_clt', coalesce(v_medida.artigo_clt, '482'),
        'data', v_medida.data_ocorrencia,
        'descricao', v_medida.descricao_ocorrido
      ),
      'origem', 'medida_disciplinar'
    );
  ELSIF v_medida.tipo = 'suspensao' THEN
    v_tipo_evento := 'S-2206';
    v_dados := jsonb_build_object(
      'medida_id', v_medida.id,
      'colaborador', jsonb_build_object(
        'id', v_colab.id, 'nome', v_colab.nome, 'cpf', v_colab.cpf, 'matricula', v_colab.matricula
      ),
      'alteracao', jsonb_build_object(
        'motivo', 'suspensao_disciplinar',
        'artigo_clt', coalesce(v_medida.artigo_clt, '474'),
        'data_inicio', v_medida.data_ocorrencia,
        'dias', v_medida.dias_suspensao
      ),
      'origem', 'medida_disciplinar'
    );
  ELSE
    RETURN jsonb_build_object('ok', false, 'erro', 'tipo_nao_gera_esocial', 'tipo', v_medida.tipo);
  END IF;

  -- Idempotência: evita duplicidade para a mesma medida
  SELECT id INTO v_evento_id
  FROM esocial_eventos
  WHERE empresa_id = v_medida.empresa_id
    AND tipo_evento = v_tipo_evento
    AND (dados->>'medida_id')::uuid = v_medida.id
  LIMIT 1;

  IF v_evento_id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', true, 'evento_id', v_evento_id, 'reused', true);
  END IF;

  INSERT INTO esocial_eventos (empresa_id, tipo_evento, dados, competencia, status)
  VALUES (v_medida.empresa_id, v_tipo_evento, v_dados, v_competencia, 'rascunho')
  RETURNING id INTO v_evento_id;

  RETURN jsonb_build_object('ok', true, 'evento_id', v_evento_id, 'tipo', v_tipo_evento);
END;
$$;

-- canonical_schema.sql:6522-6634 — resumo por colaborador, por setor, por gestor e heatmap mensal; exige admin ou rh.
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

-- canonical_schema.sql:9884-9907 — dispara a integração folha/ponto quando a medida passa a aplicada; grava 'erro' em medidas_disciplinares_integracao em vez de abortar o UPDATE.
CREATE OR REPLACE FUNCTION "public"."trg_medida_aplicada_integrar"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NEW.status_workflow = 'aplicada'
     AND (OLD.status_workflow IS DISTINCT FROM NEW.status_workflow)
     AND NEW.tipo IN ('suspensao','justa_causa','demissao_justa_causa') THEN
    BEGIN
      PERFORM public.aplicar_medida_folha_ponto(NEW.id);
    EXCEPTION WHEN OTHERS THEN
      INSERT INTO public.medidas_disciplinares_integracao (
        medida_id, empresa_id, colaborador_id, tipo_integracao, status, detalhes
      ) VALUES (
        NEW.id, NEW.empresa_id, NEW.colaborador_id,
        CASE WHEN NEW.tipo = 'suspensao' THEN 'afastamento' ELSE 'desligamento' END,
        'erro',
        jsonb_build_object('erro', SQLERRM, 'sqlstate', SQLSTATE)
      );
    END;
  END IF;
  RETURN NEW;
END;
$$;

-- canonical_schema.sql:9989-10001 — enfileira o evento eSocial quando a medida passa a aplicada.
CREATE OR REPLACE FUNCTION "public"."trg_medida_esocial_on_aplicada"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NEW.status_workflow = 'aplicada'
     AND (OLD.status_workflow IS DISTINCT FROM 'aplicada')
     AND NEW.tipo IN ('suspensao','justa_causa') THEN
    PERFORM public.enfileirar_esocial_medida_disciplinar(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

-- canonical_schema.sql:8672-8698 — liga RLS em toda tabela nova criada em public.
CREATE OR REPLACE FUNCTION "public"."rls_auto_enable"() RETURNS "event_trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;

-- COMMENT canônico da função (canonical_schema.sql:8704-8708), reproduzido na íntegra.
COMMENT ON FUNCTION "public"."rls_auto_enable"() IS 'Event trigger: ativa RLS em toda CREATE TABLE no schema public.
SECURITY DEFINER necessário para ALTER TABLE ENABLE ROW LEVEL SECURITY.
Acesso: somente postgres (sistema). Não é chamável por usuários — 
só o mecanismo interno de event triggers do PostgreSQL pode invocá-la.
Security finding secdef_exposed foi tratado: EXECUTE revogado de PUBLIC/anon.';


-- =============================================================================
-- Os 2 triggers de medidas_disciplinares
-- =============================================================================
-- Evento: AFTER UPDATE OF status_workflow FOR EACH ROW — é o que o canônico tem
-- (canonical_schema.sql:24935 e :24947) e o que os corpos esperam: ambos testam
-- `NEW.status_workflow = 'aplicada'` contra o OLD, ou seja, disparam no momento
-- em que a medida passa a aplicada. CREATE OR REPLACE TRIGGER é idempotente
-- (PG14+), mesma forma já usada em 20261013150000 e 20261121224000.
CREATE OR REPLACE TRIGGER "trg_medida_aplicada_integrar" AFTER UPDATE OF "status_workflow" ON "public"."medidas_disciplinares" FOR EACH ROW EXECUTE FUNCTION "public"."trg_medida_aplicada_integrar"();

CREATE OR REPLACE TRIGGER "trg_medida_esocial_aplicada" AFTER UPDATE OF "status_workflow" ON "public"."medidas_disciplinares" FOR EACH ROW EXECUTE FUNCTION "public"."trg_medida_esocial_on_aplicada"();


-- =============================================================================
-- O event trigger de rls_auto_enable
-- =============================================================================
-- CREATE EVENT TRIGGER não tem IF NOT EXISTS e não tem OR REPLACE. O guard
-- procura pela FUNÇÃO (evtfoid), não pelo nome: no canônico já existe um event
-- trigger ligado a rls_auto_enable() com nome que o repositório não conhece, e
-- criar um segundo ligaria RLS duas vezes por CREATE TABLE e poluiria o log.
DO $evt$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_event_trigger
    WHERE evtfoid = 'public.rls_auto_enable()'::regprocedure
  ) THEN
    CREATE EVENT TRIGGER "rls_auto_enable"
      ON ddl_command_end
      WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      EXECUTE FUNCTION public.rls_auto_enable();
  END IF;
END $evt$;


-- =============================================================================
-- ACL — superfície real do canônico (canonical_schema.sql:32350-34202)
-- =============================================================================
-- Padrão das funções vizinhas (20260912140000:623-631): REVOKE FROM PUBLIC +
-- GRANT explícito por papel. `dp_mcp_role` é papel só do canônico e não existe
-- em preview/replay — o GRANT falharia, então fica fora, igual a 20260912140000.
--
-- As 3 RPCs de jsonb mantêm a superfície canônica (PUBLIC revogado, anon nunca
-- concedido, authenticated + service_role): aplicar_medida_folha_ponto porque o
-- front a chama direto como authenticated, e as outras duas porque fazem a
-- própria autorização no corpo (tenant via get_user_empresas / has_role
-- admin|rh) — authenticated sem papel não passa.
REVOKE ALL ON FUNCTION "public"."aplicar_medida_folha_ponto"("p_medida_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."aplicar_medida_folha_ponto"("p_medida_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."aplicar_medida_folha_ponto"("p_medida_id" "uuid") TO "service_role";

REVOKE ALL ON FUNCTION "public"."enfileirar_esocial_medida_disciplinar"("p_medida_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."enfileirar_esocial_medida_disciplinar"("p_medida_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."enfileirar_esocial_medida_disciplinar"("p_medida_id" "uuid") TO "service_role";

REVOKE ALL ON FUNCTION "public"."medidas_analytics_reincidencia"("p_empresa_id" "uuid", "p_data_inicio" "date", "p_data_fim" "date") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."medidas_analytics_reincidencia"("p_empresa_id" "uuid", "p_data_inicio" "date", "p_data_fim" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."medidas_analytics_reincidencia"("p_empresa_id" "uuid", "p_data_inicio" "date", "p_data_fim" "date") TO "service_role";

-- Os 2 helpers de rate-limit: o canônico de 20260831 ainda dava EXECUTE a anon e
-- authenticated (canonical_schema.sql:32482-32485 e :32515-32518), mas o lockdown
-- POSTERIOR do repositório revogou — 20261013150000:81 (check_ciencia_rate_limit
-- FROM PUBLIC, anon, authenticated) e 20260924220000:43 + 20260924230000:24
-- (cleanup_ciencia_rate_limits). Essas duas migrations rodam ANTES desta no lote,
-- então reproduzir a ACL de 20260831 reabriria o furo. Fica o estado endurecido,
-- com o REVOKE explícito para não depender de guard que pula em banco novo.
-- As RPCs públicas de ciência chamam check_ciencia_rate_limit de dentro de
-- SECURITY DEFINER (20260728205814:113 e :172), ou seja, como o dono — anon não
-- precisa de EXECUTE direto.
REVOKE ALL ON FUNCTION "public"."check_ciencia_rate_limit"("p_rpc_name" "text", "p_identifier" "text", "p_max_requests" integer, "p_window_minutes" integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION "public"."check_ciencia_rate_limit"("p_rpc_name" "text", "p_identifier" "text", "p_max_requests" integer, "p_window_minutes" integer) FROM "anon", "authenticated";
GRANT ALL ON FUNCTION "public"."check_ciencia_rate_limit"("p_rpc_name" "text", "p_identifier" "text", "p_max_requests" integer, "p_window_minutes" integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."cleanup_ciencia_rate_limits"() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION "public"."cleanup_ciencia_rate_limits"() FROM "anon", "authenticated";
GRANT ALL ON FUNCTION "public"."cleanup_ciencia_rate_limits"() TO "service_role";

-- Rotina de cron e gatilhos internos: service_role só, como no canônico.
REVOKE ALL ON FUNCTION "public"."purgar_ferias_reconciliacao_logs_antigos"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."purgar_ferias_reconciliacao_logs_antigos"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."trg_medida_aplicada_integrar"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."trg_medida_aplicada_integrar"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."trg_medida_esocial_on_aplicada"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."trg_medida_esocial_on_aplicada"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."rls_auto_enable"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "service_role";

SET check_function_bodies = on;
