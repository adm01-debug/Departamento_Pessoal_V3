-- Calendario por unidade: o feriado de Sao Paulo nao para Rio Verde, e o de Rio Verde nao para Sao Paulo.
--   1. regra unica de onde o feriado vale, e o lugar de cada pessoa pelo departamento;
--   2. dia util, prazo e inicio de ferias aceitam o lugar; sem lugar, vale a cidade padrao dos prazos da empresa,
--      que comeca em Sao Paulo e devolve exatamente a lista de hoje;
--   3. datas que a lei define: 20/11 nacional, Corpus Christi municipal de Sao Paulo, os dois municipais de Rio Verde.
-- Nada e apagado. Carnaval e Corpus Christi em Rio Verde sao escolha da empresa e nao mudam aqui.
SET lock_timeout = '10s';

CREATE OR REPLACE FUNCTION public.feriado_vale_em(_uf text, _cidade text, _local_uf text, _local_cidade text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp AS $fn$
  SELECT COALESCE(NULLIF(upper(btrim(_uf)), '') = NULLIF(upper(btrim(_local_uf)), ''), true)
     -- 'Sao Paulo' e 'São Paulo' sao a mesma cidade
     AND COALESCE(NULLIF(translate(lower(btrim(_cidade)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), '') = NULLIF(translate(lower(btrim(_local_cidade)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), ''), true)
$fn$;
COMMENT ON FUNCTION public.feriado_vale_em(text, text, text, text) IS 'Feriado sem uf/cidade vale em todo lugar. Lugar desconhecido: vale todo feriado.';
REVOKE ALL ON FUNCTION public.feriado_vale_em(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.feriado_vale_em(text, text, text, text) TO authenticated, service_role;

-- Quem pede prazo sem dizer a cidade nao pode ganhar os feriados novos das outras unidades.
ALTER TABLE public.empresas
  ADD COLUMN IF NOT EXISTS prazo_uf text,
  ADD COLUMN IF NOT EXISTS prazo_cidade text,
  DROP CONSTRAINT IF EXISTS empresas_prazo_uf_chk,
  ADD CONSTRAINT empresas_prazo_uf_chk CHECK (prazo_uf ~ '^[A-Z]{2}$');
COMMENT ON COLUMN public.empresas.prazo_cidade IS 'Cidade dos prazos de quem nao informa lugar. Vazio: contam os feriados de todas as unidades.';
UPDATE public.empresas e SET prazo_uf = 'SP', prazo_cidade = 'São Paulo'
 WHERE e.prazo_uf IS NULL AND EXISTS (SELECT 1 FROM public.feriados f WHERE f.empresa_id = e.id AND f.cidade = 'São Paulo');

CREATE OR REPLACE FUNCTION public.calendario_lugar(p_empresa_id uuid, p_uf text, p_cidade text)
RETURNS TABLE (uf text, cidade text) LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT CASE WHEN p_uf IS NULL AND p_cidade IS NULL THEN e.prazo_uf ELSE p_uf END,
         CASE WHEN p_uf IS NULL AND p_cidade IS NULL THEN e.prazo_cidade ELSE p_cidade END
    FROM (VALUES (1)) x(n) LEFT JOIN public.empresas e ON e.id = p_empresa_id
$fn$;
REVOKE ALL ON FUNCTION public.calendario_lugar(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.calendario_lugar(uuid, text, text) TO authenticated, service_role;

-- O departamento diz onde a pessoa trabalha; sem isso, a cidade da empresa. Roda com a permissao de quem chama.
CREATE OR REPLACE FUNCTION public.local_do_colaborador(_colaborador_id uuid)
RETURNS TABLE (uf text, cidade text) LANGUAGE sql STABLE SET search_path = pg_catalog, public, pg_temp AS $fn$
  SELECT CASE WHEN d.uf IS NULL THEN NULLIF(btrim(e.uf), '') ELSE d.uf END,
         CASE WHEN d.uf IS NULL THEN NULLIF(btrim(e.cidade), '') ELSE d.cidade END
    FROM public.colaboradores c
    LEFT JOIN public.empresas e ON e.id = c.empresa_id
    LEFT JOIN LATERAL (
      SELECT x.uf, x.cidade FROM public.departamentos x
       WHERE x.empresa_id = c.empresa_id AND lower(btrim(x.nome)) = lower(btrim(c.departamento)) AND x.ativo IS NOT FALSE
       ORDER BY x.created_at, x.id LIMIT 1) d ON true
   WHERE c.id = _colaborador_id
$fn$;
REVOKE ALL ON FUNCTION public.local_do_colaborador(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.local_do_colaborador(uuid) TO authenticated, service_role;

-- audit-migration-style: allow-silent-drop a mesma funcao volta logo abaixo com o lugar; duas versoes deixariam a chamada ambigua
DROP FUNCTION IF EXISTS public.calendario_eh_dia_util(uuid, date);
CREATE OR REPLACE FUNCTION public.calendario_eh_dia_util(p_empresa_id uuid, p_data date, p_uf text DEFAULT NULL::text, p_cidade text DEFAULT NULL::text) RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO 'public', 'pg_catalog'
    AS $$
  SELECT public.eh_dia_util_br(p_data)
     AND NOT EXISTS (
       SELECT 1
       FROM public.feriados AS f
       WHERE f.data = p_data
         AND (f.empresa_id IS NULL OR f.empresa_id = p_empresa_id)
         AND (SELECT public.feriado_vale_em(f.uf, f.cidade, l.uf, l.cidade) FROM public.calendario_lugar(p_empresa_id, p_uf, p_cidade) l)
     );
$$;
REVOKE ALL ON FUNCTION public.calendario_eh_dia_util(uuid, date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.calendario_eh_dia_util(uuid, date, text, text) TO authenticated, service_role;
COMMENT ON FUNCTION public.calendario_eh_dia_util(uuid, date, text, text) IS 'RB-005/DEC-02: seg–sex, fora dos feriados nacionais de data fixa (eh_dia_util_br) e dos feriados cadastrados da empresa ou globais. Com p_uf/p_cidade, so os feriados daquele lugar; sem eles, os da cidade padrao dos prazos da empresa.';

-- audit-migration-style: allow-silent-drop a mesma funcao volta logo abaixo com o lugar; duas versoes deixariam a chamada ambigua
DROP FUNCTION IF EXISTS public.calendario_feriados(uuid, date, date);
CREATE OR REPLACE FUNCTION public.calendario_feriados(p_empresa_id uuid, p_de date, p_ate date, p_uf text DEFAULT NULL::text, p_cidade text DEFAULT NULL::text) RETURNS TABLE(data date, descricao text, tipo text, uf text, cidade text, origem text)
    LANGUAGE sql STABLE
    SET search_path TO 'public', 'pg_catalog'
    AS $$
  SELECT DISTINCT ON (dias.dia)
    dias.dia,
    COALESCE(f.descricao::text, 'Feriado nacional de data fixa'),
    COALESCE(f.tipo::text, 'nacional'),
    f.uf::text,
    f.cidade::text,
    CASE WHEN f.id IS NULL THEN 'data_fixa' ELSE 'cadastro' END
  FROM (
    SELECT g::date AS dia
    FROM generate_series(p_de, p_ate, interval '1 day') AS g
    WHERE p_de IS NOT NULL
      AND p_ate IS NOT NULL
      AND p_ate >= p_de
      AND p_ate - p_de <= 1100
  ) AS dias
  LEFT JOIN public.feriados AS f
    ON f.data = dias.dia
   AND (f.empresa_id IS NULL OR f.empresa_id = p_empresa_id)
   AND (SELECT public.feriado_vale_em(f.uf, f.cidade, l.uf, l.cidade) FROM public.calendario_lugar(p_empresa_id, p_uf, p_cidade) l)
  WHERE f.id IS NOT NULL
     OR public.eh_feriado_fixo_br(dias.dia)
  ORDER BY dias.dia, (f.empresa_id IS NULL), f.created_at;
$$;
REVOKE ALL ON FUNCTION public.calendario_feriados(uuid, date, date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.calendario_feriados(uuid, date, date, text, text) TO authenticated, service_role;
COMMENT ON FUNCTION public.calendario_feriados(uuid, date, date, text, text) IS 'RB-005/DEC-02: dias sem expediente entre p_de e p_ate (máx. 1100 dias): feriados cadastrados da empresa e globais + nacionais de data fixa. Dia útil = seg–sex fora desta lista. Com p_uf/p_cidade, so os feriados daquele lugar; sem eles, os da cidade padrao dos prazos da empresa.';

-- audit-migration-style: allow-silent-drop a mesma funcao volta logo abaixo com o lugar; duas versoes deixariam a chamada ambigua
DROP FUNCTION IF EXISTS public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text);
CREATE OR REPLACE FUNCTION public.calendario_horas_uteis_entre(p_empresa_id uuid, p_inicio timestamp with time zone, p_fim timestamp with time zone, p_expediente_inicio time without time zone DEFAULT '08:00:00'::time without time zone, p_expediente_fim time without time zone DEFAULT '18:00:00'::time without time zone, p_fuso text DEFAULT 'America/Sao_Paulo'::text, p_uf text DEFAULT NULL::text, p_cidade text DEFAULT NULL::text) RETURNS numeric
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_a timestamp;
  v_b timestamp;
  v_dia date;
  v_de timestamp;
  v_ate timestamp;
  v_total interval := interval '0';
BEGIN
  IF p_inicio IS NULL OR p_fim IS NULL THEN
    RETURN NULL;
  END IF;
  IF p_expediente_inicio IS NULL OR p_expediente_fim IS NULL
     OR p_expediente_inicio >= p_expediente_fim THEN
    RAISE EXCEPTION 'calendario_horas_uteis_entre: expediente inválido (% a %)',
      p_expediente_inicio, p_expediente_fim
      USING ERRCODE = '22023';
  END IF;
  IF p_fim < p_inicio THEN
    RETURN -public.calendario_horas_uteis_entre(
      p_empresa_id, p_fim, p_inicio, p_expediente_inicio, p_expediente_fim, p_fuso, p_uf, p_cidade);
  END IF;

  v_a := p_inicio AT TIME ZONE p_fuso;
  v_b := p_fim AT TIME ZONE p_fuso;
  IF v_b::date - v_a::date > 3700 THEN
    RAISE EXCEPTION 'calendario_horas_uteis_entre: intervalo passa de 10 anos'
      USING ERRCODE = '22023';
  END IF;

  v_dia := v_a::date;
  WHILE v_dia <= v_b::date LOOP
    IF public.calendario_eh_dia_util(p_empresa_id, v_dia, p_uf, p_cidade) THEN
      v_de := GREATEST(v_a, v_dia + p_expediente_inicio);
      v_ate := LEAST(v_b, v_dia + p_expediente_fim);
      IF v_ate > v_de THEN
        v_total := v_total + (v_ate - v_de);
      END IF;
    END IF;
    v_dia := v_dia + 1;
  END LOOP;

  RETURN round((EXTRACT(EPOCH FROM v_total) / 3600.0)::numeric, 4);
END;
$$;
REVOKE ALL ON FUNCTION public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text, text, text) TO authenticated, service_role;
COMMENT ON FUNCTION public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text, text, text) IS 'RB-005/DEC-02: horas úteis entre p_inicio e p_fim (negativo se p_fim < p_inicio), mesmo expediente e feriados de calendario_somar_horas_uteis. Com p_uf/p_cidade, so os feriados daquele lugar; sem eles, os da cidade padrao dos prazos da empresa.';

-- audit-migration-style: allow-silent-drop a mesma funcao volta logo abaixo com o lugar; duas versoes deixariam a chamada ambigua
DROP FUNCTION IF EXISTS public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text);
CREATE OR REPLACE FUNCTION public.calendario_somar_horas_uteis(p_empresa_id uuid, p_inicio timestamp with time zone, p_horas numeric, p_expediente_inicio time without time zone DEFAULT '08:00:00'::time without time zone, p_expediente_fim time without time zone DEFAULT '18:00:00'::time without time zone, p_fuso text DEFAULT 'America/Sao_Paulo'::text, p_uf text DEFAULT NULL::text, p_cidade text DEFAULT NULL::text) RETURNS timestamp with time zone
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public', 'pg_catalog'
    AS $$
DECLARE
  v_local timestamp;
  v_dia date;
  v_hora time;
  v_resta interval;
  v_livre interval;
  v_dias integer := 0;
BEGIN
  IF p_inicio IS NULL OR p_horas IS NULL THEN
    RETURN NULL;
  END IF;
  IF p_horas < 0 OR p_horas > 20000 THEN
    RAISE EXCEPTION 'calendario_somar_horas_uteis: horas fora da faixa 0..20000 (%)', p_horas
      USING ERRCODE = '22023';
  END IF;
  IF p_expediente_inicio IS NULL OR p_expediente_fim IS NULL
     OR p_expediente_inicio >= p_expediente_fim THEN
    RAISE EXCEPTION 'calendario_somar_horas_uteis: expediente inválido (% a %)',
      p_expediente_inicio, p_expediente_fim
      USING ERRCODE = '22023';
  END IF;
  IF p_horas = 0 THEN
    RETURN p_inicio;
  END IF;

  v_local := p_inicio AT TIME ZONE p_fuso;
  v_dia := v_local::date;
  v_hora := v_local::time;
  v_resta := make_interval(secs => (p_horas * 3600)::double precision);

  LOOP
    v_dias := v_dias + 1;
    IF v_dias > 3700 THEN
      RAISE EXCEPTION 'calendario_somar_horas_uteis: prazo passa de 10 anos'
        USING ERRCODE = '22023';
    END IF;

    IF v_hora < p_expediente_fim AND public.calendario_eh_dia_util(p_empresa_id, v_dia, p_uf, p_cidade) THEN
      IF v_hora < p_expediente_inicio THEN
        v_hora := p_expediente_inicio;
      END IF;
      v_livre := p_expediente_fim - v_hora;
      IF v_resta <= v_livre THEN
        RETURN ((v_dia + v_hora) + v_resta) AT TIME ZONE p_fuso;
      END IF;
      v_resta := v_resta - v_livre;
    END IF;

    v_dia := v_dia + 1;
    v_hora := p_expediente_inicio;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text, text, text) TO authenticated, service_role;
COMMENT ON FUNCTION public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text, text, text) IS 'RB-005/DEC-02: prazo = p_inicio + p_horas úteis (expediente padrão 08:00–18:00 seg–sex, America/Sao_Paulo; feriados de calendario_eh_dia_util). Prazo que termina no fim do expediente fica no fim do expediente. Com p_uf/p_cidade, so os feriados daquele lugar; sem eles, os da cidade padrao dos prazos da empresa.';

-- audit-migration-style: allow-silent-drop a mesma funcao volta logo abaixo com o lugar; duas versoes deixariam a chamada ambigua
DROP FUNCTION IF EXISTS public.eh_dia_valido_inicio_ferias(uuid, date);
CREATE OR REPLACE FUNCTION public.eh_dia_valido_inicio_ferias(p_empresa_id uuid, p_data date, p_uf text DEFAULT NULL::text, p_cidade text DEFAULT NULL::text) RETURNS TABLE(ok boolean, motivo text)
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public'
    AS $$
DECLARE
  v_offset integer;
  v_dia date;
  v_dow integer;
  v_feriado record;
BEGIN
  IF p_data IS NULL THEN
    RETURN QUERY SELECT false, 'FERIAS_INICIO_INVALIDO: data de início não informada.'; RETURN;
  END IF;

  -- Regra: o próprio dia + 2 dias seguintes não podem ser feriado nem DSR (domingo)
  FOR v_offset IN 0..2 LOOP
    v_dia := p_data + v_offset;
    v_dow := EXTRACT(DOW FROM v_dia); -- 0 = domingo

    IF v_dow = 0 THEN
      IF v_offset = 0 THEN
        RETURN QUERY SELECT false, 'FERIAS_INICIO_INVALIDO: férias não podem iniciar em domingo (DSR).'; RETURN;
      ELSE
        RETURN QUERY SELECT false, format('FERIAS_INICIO_INVALIDO: início a %s dia(s) do DSR (domingo em %s). Art. 134 §3º CLT.', v_offset, to_char(v_dia,'DD/MM/YYYY')); RETURN;
      END IF;
    END IF;

    SELECT id, descricao INTO v_feriado
    FROM public.feriados f
    WHERE data = v_dia
      AND (empresa_id IS NULL OR empresa_id = p_empresa_id)
      AND (SELECT public.feriado_vale_em(f.uf, f.cidade, l.uf, l.cidade) FROM public.calendario_lugar(p_empresa_id, p_uf, p_cidade) l)
    LIMIT 1;

    IF FOUND THEN
      IF v_offset = 0 THEN
        RETURN QUERY SELECT false, format('FERIAS_INICIO_INVALIDO: %s é feriado (%s).', to_char(v_dia,'DD/MM/YYYY'), v_feriado.descricao); RETURN;
      ELSE
        RETURN QUERY SELECT false, format('FERIAS_INICIO_INVALIDO: início a %s dia(s) do feriado %s (%s). Art. 134 §3º CLT.', v_offset, v_feriado.descricao, to_char(v_dia,'DD/MM/YYYY')); RETURN;
      END IF;
    END IF;
  END LOOP;

  RETURN QUERY SELECT true, NULL::text;
END;
$$;
REVOKE ALL ON FUNCTION public.eh_dia_valido_inicio_ferias(uuid, date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eh_dia_valido_inicio_ferias(uuid, date, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.trg_ferias_validar_inicio() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  v_ok boolean;
  v_motivo text;
  v_uf text;
  v_cidade text;
BEGIN
  IF COALESCE(NEW.cancelado, false) = true THEN
    RETURN NEW;
  END IF;
  -- Coletiva: pular a regra (definida pela empresa)
  IF NEW.ferias_coletiva_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT l.uf, l.cidade INTO v_uf, v_cidade FROM public.local_do_colaborador(NEW.colaborador_id) l;
  SELECT ok, motivo INTO v_ok, v_motivo
    FROM public.eh_dia_valido_inicio_ferias(NEW.empresa_id, NEW.data_inicio, v_uf, v_cidade);

  IF NOT v_ok THEN
    RAISE EXCEPTION '%', v_motivo USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DO $acesso$
BEGIN
  IF to_regrole('dp_mcp_role') IS NOT NULL THEN
    GRANT EXECUTE ON FUNCTION public.feriado_vale_em(text, text, text, text) TO dp_mcp_role;
    GRANT EXECUTE ON FUNCTION public.calendario_lugar(uuid, text, text) TO dp_mcp_role;
    GRANT EXECUTE ON FUNCTION public.calendario_eh_dia_util(uuid, date, text, text) TO dp_mcp_role;
    GRANT EXECUTE ON FUNCTION public.calendario_feriados(uuid, date, date, text, text) TO dp_mcp_role;
    GRANT EXECUTE ON FUNCTION public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text, text, text) TO dp_mcp_role;
    GRANT EXECUTE ON FUNCTION public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text, text, text) TO dp_mcp_role;
    GRANT EXECUTE ON FUNCTION public.eh_dia_valido_inicio_ferias(uuid, date, text, text) TO dp_mcp_role;
  END IF;
END $acesso$;

-- Quem esta sem cidade aparece na lista do RH e no aviso da semana.
CREATE OR REPLACE VIEW public.vw_colaboradores_situacao_cadastro
WITH (security_invoker = true) AS
SELECT c.id AS colaborador_id,
       c.empresa_id,
       c.nome_completo,
       c.status,
       c.cadastro_incompleto,
       array_remove(ARRAY[
         CASE WHEN c.cpf IS NULL THEN 'cpf' END,
         CASE WHEN c.nome_mae IS NULL THEN 'nome_mae' END,
         CASE WHEN c.data_admissao IS NULL THEN 'data_admissao' END,
         CASE WHEN c.tipo_contrato IS NULL THEN 'tipo_contrato' END,
         CASE WHEN NOT c.salario_base > 0 AND COALESCE(c.tipo_contrato::text, '') NOT IN ('pj', 'representante') THEN 'salario_base' END
       ], NULL) AS falta_para_ativar,
       array_remove(ARRAY[
         -- sem ligacao com a lista de cargos: regra por cargo e outros sistemas nao reconhecem
         CASE WHEN c.cargo = 'A definir' OR c.cargo_id IS NULL THEN 'cargo' END,
         CASE WHEN c.departamento = 'A definir' THEN 'departamento' END,
         CASE WHEN c.unidade IS NULL THEN 'unidade' END,
         -- horario proprio, jornada ligada ou o do departamento inteiro: sem nenhum, o ponto fica a confirmar
         CASE WHEN c.jornada_id IS NULL AND (c.horario_entrada IS NULL OR c.horario_saida IS NULL) AND COALESCE(c.tipo_contrato::text, '') NOT IN ('pj', 'representante')
                   AND NOT EXISTS (SELECT 1 FROM public.departamentos d WHERE d.empresa_id = c.empresa_id AND lower(btrim(d.nome)) = lower(btrim(c.departamento)) AND d.ativo IS NOT FALSE
                                      AND num_nulls(d.expediente_dias, d.expediente_entrada, d.expediente_saida, d.expediente_intervalo_minutos) = 0) THEN 'jornada_id' END,
         CASE WHEN c.pis_pasep IS NULL AND COALESCE(c.tipo_contrato::text, '') NOT IN ('pj', 'representante') THEN 'pis_pasep' END,
         CASE WHEN c.data_nascimento IS NULL THEN 'data_nascimento' END,
         CASE WHEN c.status = 'desligado' AND c.data_desligamento IS NULL THEN 'data_desligamento' END,
         -- sem cidade, contam os feriados de todas as unidades e paga a mais; cidade escrita errado perde o feriado municipal
         CASE WHEN COALESCE(c.tipo_contrato::text, '') NOT IN ('pj', 'representante')
                   AND NOT EXISTS (SELECT 1 FROM public.local_do_colaborador(c.id) l JOIN public.feriados f ON f.tipo = 'municipal' AND (f.empresa_id = c.empresa_id OR f.empresa_id IS NULL)
                                      WHERE l.cidade IS NOT NULL AND public.feriado_vale_em(f.uf, f.cidade, l.uf, l.cidade)) THEN 'cidade_do_departamento' END,
         CASE WHEN c.empregador_id IS NULL AND COALESCE(c.tipo_contrato::text, '') NOT IN ('pj', 'representante') THEN 'empregador_id' END,
         -- o cadastro diz um vinculo e o cargo pede outro
         CASE WHEN c.tipo_contrato IS NOT NULL AND (SELECT k.tipo_contrato_padrao FROM public.cargos k WHERE k.id = c.cargo_id) <> c.tipo_contrato
              THEN 'tipo_contrato_do_cargo' END
       ], NULL) AS falta_completar,
       (SELECT count(*) FROM public.colaboradores_conferencia f
         WHERE f.colaborador_id = c.id AND f.situacao = 'pendente') AS conferencias_pendentes
  FROM public.colaboradores c
 WHERE NOT COALESCE(c.metadata, '{}'::jsonb) ? 'arquivado';

CREATE OR REPLACE FUNCTION public.avisar_rh_cadastro_pendente()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE
  r record;
  v_linhas integer;
  v_total integer := 0;
BEGIN
  FOR r IN
    SELECT v.empresa_id, count(*) FILTER (WHERE 'empregador_id' = ANY (v.falta_completar)) AS sem_cnpj,
           count(*) FILTER (WHERE 'tipo_contrato_do_cargo' = ANY (v.falta_completar)) AS vinculo,
           count(*) FILTER (WHERE 'jornada_id' = ANY (v.falta_completar)) AS sem_jornada,
           count(*) FILTER (WHERE 'cidade_do_departamento' = ANY (v.falta_completar)) AS sem_cidade
      FROM public.vw_colaboradores_situacao_cadastro v JOIN public.colaboradores c ON c.id = v.colaborador_id
     WHERE public.colaborador_trabalha(c.status, c.metadata)
     GROUP BY v.empresa_id
    HAVING count(*) FILTER (WHERE v.falta_completar && ARRAY['empregador_id', 'tipo_contrato_do_cargo', 'jornada_id', 'cidade_do_departamento']) > 0
  LOOP
    INSERT INTO public.notificacoes (user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id)
    SELECT DISTINCT ur.user_id, r.empresa_id, 'aviso', 'Cadastros para completar',
           concat_ws(' ', CASE WHEN r.sem_cnpj > 0 THEN r.sem_cnpj || ' pessoa(s) sem o CNPJ de registro definido.' END,
                          CASE WHEN r.vinculo > 0 THEN r.vinculo || ' pessoa(s) com vínculo diferente do previsto para o cargo.' END,
                          CASE WHEN r.sem_jornada > 0 THEN r.sem_jornada || ' pessoa(s) com horário a confirmar: o ponto não gera hora extra nem falta.' END,
                          CASE WHEN r.sem_cidade > 0 THEN r.sem_cidade || ' pessoa(s) sem cidade no departamento, ou com cidade sem feriado cadastrado.' END),
           'cadastro_pendente', r.empresa_id
      FROM public.user_roles ur
      JOIN public.user_empresas ue ON ue.user_id = ur.user_id AND ue.empresa_id = r.empresa_id
     WHERE (ur.role = 'rh' OR (ur.role = 'admin' AND NOT EXISTS (
              SELECT 1 FROM public.user_roles x JOIN public.user_empresas y ON y.user_id = x.user_id
               WHERE x.role = 'rh' AND y.empresa_id = r.empresa_id)))
       AND NOT EXISTS (SELECT 1 FROM public.notificacoes n WHERE n.user_id = ur.user_id AND n.entidade_tipo = 'cadastro_pendente'
                          AND n.entidade_id = r.empresa_id AND n.created_at > now() - interval '6 days');
    GET DIAGNOSTICS v_linhas = ROW_COUNT;
    v_total := v_total + v_linhas;
  END LOOP;
  RETURN v_total;
END
$fn$;

-- 3. DATAS QUE A LEI DEFINE ---------------------------------------------------------
-- Lei 14.759/2023
UPDATE public.feriados SET tipo = 'nacional', uf = NULL, cidade = NULL
 WHERE to_char(data, 'MM-DD') = '11-20' AND data >= DATE '2024-01-01' AND tipo = 'facultativo';
-- Nao ha lei federal: em Sao Paulo e feriado municipal (Decreto municipal 65.814/2026); em Rio Verde e ponto facultativo.
UPDATE public.feriados SET tipo = 'municipal', uf = 'SP', cidade = 'São Paulo'
 WHERE tipo = 'nacional' AND descricao ILIKE 'Corpus Christi%';
-- Rio Verde: Decretos municipais 080/2022 e 1.478/2014
INSERT INTO public.feriados (data, descricao, tipo, uf, cidade, empresa_id)
SELECT make_date(a.ano, n.mes, n.dia), n.nome, 'municipal', 'GO', 'Rio Verde', a.empresa_id
  FROM (SELECT DISTINCT f.empresa_id, extract(year FROM f.data)::int AS ano FROM public.feriados f WHERE f.empresa_id IS NOT NULL AND f.cidade = 'São Paulo') a
 CROSS JOIN (VALUES (1, 20, 'São Sebastião, padroeiro de Rio Verde'), (8, 5, 'Aniversário de Rio Verde')) n(mes, dia, nome)
 WHERE NOT EXISTS (SELECT 1 FROM public.feriados f WHERE f.empresa_id = a.empresa_id AND f.data = make_date(a.ano, n.mes, n.dia) AND f.cidade = 'Rio Verde');

-- Estadual sem estado ou municipal sem cidade valeria para todo mundo.
ALTER TABLE public.feriados
  DROP CONSTRAINT IF EXISTS feriados_lugar_chk,
  ADD CONSTRAINT feriados_lugar_chk CHECK ((tipo <> 'estadual' OR uf IS NOT NULL) AND (tipo <> 'municipal' OR (uf IS NOT NULL AND cidade IS NOT NULL)));

RESET lock_timeout;
