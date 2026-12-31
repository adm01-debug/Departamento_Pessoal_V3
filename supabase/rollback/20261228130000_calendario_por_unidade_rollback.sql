-- Desfaz 20261228130000_calendario_por_unidade.sql: o calendario volta a ser uma regra so por empresa
-- (sem feriado por UF/cidade, sem local_do_colaborador e sem prazos por unidade).
--
-- ORDEM: rodar DEPOIS do desfazer de 20261228110000 (relogio) — este restaura aqui as funcoes
-- que aquele nao toca. Pode rodar antes ou depois do desfazer de 20261228100000.
--
-- O QUE PERDE: a escolha do feriado por cidade/UF (empresas.prazo_uf/prazo_cidade, colunas
-- feriados.uf/cidade usadas para filtrar, local_do_colaborador, calendario_lugar, feriado_vale_em).
-- Os feriados gravados FICAM, com as linhas e a UF/cidade que o RH preencheu; so deixam de ser lidos.
--
-- O QUE NAO TOCA: nenhuma tabela, coluna ou linha e apagada. feriados.uf/cidade e
-- empresas.prazo_uf/prazo_cidade continuam no banco, com o dado preenchido.
--
-- As 5 funcoes do calendario voltam ao corpo da main, byte a byte (20261207120000), e
-- eh_dia_valido_inicio_ferias volta ao corpo de 20260722195951.
-- Transacao obrigatoria: a recusa (RAISE EXCEPTION) cancela tudo; sem isto o psql seguia
-- e executava os comandos seguintes. Rodar com: psql -v ON_ERROR_STOP=1 --single-transaction
\set ON_ERROR_STOP on
BEGIN;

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
         CASE WHEN NOT c.salario_base > 0 THEN 'salario_base' END
       ], NULL) AS falta_para_ativar,
       array_remove(ARRAY[
         -- sem ligacao com a lista de cargos: regra por cargo e outros sistemas nao reconhecem
         CASE WHEN c.cargo = 'A definir' OR c.cargo_id IS NULL THEN 'cargo' END,
         CASE WHEN c.departamento = 'A definir' THEN 'departamento' END,
         CASE WHEN c.unidade IS NULL THEN 'unidade' END,
         CASE WHEN c.jornada_id IS NULL THEN 'jornada_id' END,
         CASE WHEN c.pis_pasep IS NULL THEN 'pis_pasep' END,
         CASE WHEN c.data_nascimento IS NULL THEN 'data_nascimento' END,
         CASE WHEN c.status = 'desligado' AND c.data_desligamento IS NULL THEN 'data_desligamento' END
       ], NULL) AS falta_completar,
       (SELECT count(*) FROM public.colaboradores_conferencia f
         WHERE f.colaborador_id = c.id AND f.situacao = 'pendente') AS conferencias_pendentes
  FROM public.colaboradores c
 WHERE NOT COALESCE(c.metadata, '{}'::jsonb) ? 'arquivado';


-- As funcoes novas saem so depois: sao dependentes da view restaurada acima so por local_do_colaborador.

-- Gatilho de ferias: sai antes das funcoes que ele chama.
DROP TRIGGER IF EXISTS trg_ferias_validar_inicio ON public.ferias;

CREATE OR REPLACE FUNCTION public.calendario_feriados(
  p_empresa_id uuid,
  p_de date,
  p_ate date
)
RETURNS TABLE (data date, descricao text, tipo text, uf text, cidade text, origem text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_catalog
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
  WHERE f.id IS NOT NULL
     OR public.eh_feriado_fixo_br(dias.dia)
  ORDER BY dias.dia, (f.empresa_id IS NULL), f.created_at;
$$;

COMMENT ON FUNCTION public.calendario_feriados(uuid, date, date) IS
  'RB-005/DEC-02: dias sem expediente entre p_de e p_ate (máx. 1100 dias): feriados cadastrados da empresa e globais + nacionais de data fixa. Dia útil = seg–sex fora desta lista.';

CREATE OR REPLACE FUNCTION public.calendario_eh_dia_util(
  p_empresa_id uuid,
  p_data date
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
  SELECT public.eh_dia_util_br(p_data)
     AND NOT EXISTS (
       SELECT 1
       FROM public.feriados AS f
       WHERE f.data = p_data
         AND (f.empresa_id IS NULL OR f.empresa_id = p_empresa_id)
     );
$$;

COMMENT ON FUNCTION public.calendario_eh_dia_util(uuid, date) IS
  'RB-005/DEC-02: seg–sex, fora dos feriados nacionais de data fixa (eh_dia_util_br) e dos feriados cadastrados da empresa ou globais.';

CREATE OR REPLACE FUNCTION public.calendario_somar_horas_uteis(
  p_empresa_id uuid,
  p_inicio timestamptz,
  p_horas numeric,
  p_expediente_inicio time DEFAULT '08:00',
  p_expediente_fim time DEFAULT '18:00',
  p_fuso text DEFAULT 'America/Sao_Paulo'
)
RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, pg_catalog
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

    IF v_hora < p_expediente_fim AND public.calendario_eh_dia_util(p_empresa_id, v_dia) THEN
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

COMMENT ON FUNCTION public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text) IS
  'RB-005/DEC-02: prazo = p_inicio + p_horas úteis (expediente padrão 08:00–18:00 seg–sex, America/Sao_Paulo; feriados de calendario_eh_dia_util). Prazo que termina no fim do expediente fica no fim do expediente.';

CREATE OR REPLACE FUNCTION public.calendario_horas_uteis_entre(
  p_empresa_id uuid,
  p_inicio timestamptz,
  p_fim timestamptz,
  p_expediente_inicio time DEFAULT '08:00',
  p_expediente_fim time DEFAULT '18:00',
  p_fuso text DEFAULT 'America/Sao_Paulo'
)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, pg_catalog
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
      p_empresa_id, p_fim, p_inicio, p_expediente_inicio, p_expediente_fim, p_fuso);
  END IF;

  v_a := p_inicio AT TIME ZONE p_fuso;
  v_b := p_fim AT TIME ZONE p_fuso;
  IF v_b::date - v_a::date > 3700 THEN
    RAISE EXCEPTION 'calendario_horas_uteis_entre: intervalo passa de 10 anos'
      USING ERRCODE = '22023';
  END IF;

  v_dia := v_a::date;
  WHILE v_dia <= v_b::date LOOP
    IF public.calendario_eh_dia_util(p_empresa_id, v_dia) THEN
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

COMMENT ON FUNCTION public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text) IS
  'RB-005/DEC-02: horas úteis entre p_inicio e p_fim (negativo se p_fim < p_inicio), mesmo expediente e feriados de calendario_somar_horas_uteis.';

REVOKE ALL ON FUNCTION public.calendario_feriados(uuid, date, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.calendario_eh_dia_util(uuid, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.calendario_feriados(uuid, date, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.calendario_eh_dia_util(uuid, date) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.eh_dia_valido_inicio_ferias(
  p_empresa_id uuid,
  p_data date
)
RETURNS TABLE (ok boolean, motivo text)
LANGUAGE plpgsql
STABLE
SET search_path = public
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
    FROM public.feriados
    WHERE data = v_dia
      AND (empresa_id IS NULL OR empresa_id = p_empresa_id)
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

-- No ar hoje esta função tem anon=X e =X (aberta a visitante). O desfazer não repete isso:
-- fecha para PUBLIC e anon, e mantém só quem precisa.
REVOKE ALL ON FUNCTION public.eh_dia_valido_inicio_ferias(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.eh_dia_valido_inicio_ferias(uuid, date) TO authenticated, service_role;


CREATE OR REPLACE FUNCTION public.trg_ferias_validar_inicio()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_ok boolean;
  v_motivo text;
BEGIN
  IF COALESCE(NEW.cancelado, false) = true THEN
    RETURN NEW;
  END IF;
  -- Coletiva: pular a regra (definida pela empresa)
  IF NEW.ferias_coletiva_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT ok, motivo INTO v_ok, v_motivo
    FROM public.eh_dia_valido_inicio_ferias(NEW.empresa_id, NEW.data_inicio);

  IF NOT v_ok THEN
    RAISE EXCEPTION '%', v_motivo USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ferias_validar_inicio ON public.ferias;
CREATE TRIGGER trg_ferias_validar_inicio
BEFORE INSERT OR UPDATE OF data_inicio, ferias_coletiva_id, cancelado
ON public.ferias
FOR EACH ROW
EXECUTE FUNCTION public.trg_ferias_validar_inicio();

-- Função de gatilho não é chamável por visitante; no ar hoje ela tem anon=X.
REVOKE ALL ON FUNCTION public.trg_ferias_validar_inicio() FROM PUBLIC, anon;

-- avisar_rh_cadastro_pendente nasceu nesta migration: sai.
DROP FUNCTION IF EXISTS public.avisar_rh_cadastro_pendente();

-- Assinaturas novas por ultimo: saem depois que ninguem mais as usa.
DROP FUNCTION IF EXISTS public.local_do_colaborador(uuid);
DROP FUNCTION IF EXISTS public.calendario_lugar(uuid, text, text);
DROP FUNCTION IF EXISTS public.calendario_eh_dia_util(uuid, date, text, text);
DROP FUNCTION IF EXISTS public.calendario_feriados(uuid, date, date, text, text);
DROP FUNCTION IF EXISTS public.calendario_horas_uteis_entre(uuid, timestamptz, timestamptz, time, time, text, text, text);
DROP FUNCTION IF EXISTS public.calendario_somar_horas_uteis(uuid, timestamptz, numeric, time, time, text, text, text);
DROP FUNCTION IF EXISTS public.eh_dia_valido_inicio_ferias(uuid, date, text, text);
DROP FUNCTION IF EXISTS public.feriado_vale_em(text, text, text, text);

COMMIT;
