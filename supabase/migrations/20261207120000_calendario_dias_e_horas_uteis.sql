-- RB-005 (plano de replicação do Bitrix, DEC-02 aprovada pelo dono em 06/12/2026):
-- o DP V3 é a fonte única de feriados e horas úteis para todos os prazos e SLAs
-- do ecossistema (RN-16, régua de prazos da Parte 5.11: 1 h, 2 h e 8 h úteis).
--
-- O que já existia e é reaproveitado, sem mudar o comportamento atual:
--   * public.feriados (20251216170303, empresa_id em 20251220140409): cadastro
--     da tela /feriados — feriados móveis, estaduais, municipais e facultativos
--     por empresa (empresa_id NULL = vale para todas).
--   * public.eh_dia_util_br(date) e public.eh_feriado_fixo_br(date)
--     (20261111000000): seg–sex menos os 9 feriados nacionais de data fixa.
--     Continuam IMMUTABLE e intactas (a view do Art. 145 depende delas).
--
-- O que esta migration acrescenta (só funções; nenhuma tabela nova):
--   1. calendario_feriados(empresa, de, ate): a lista que os outros sistemas
--      copiam — cadastro da empresa + globais + datas fixas, sem duplicar dia.
--   2. calendario_eh_dia_util(empresa, data): eh_dia_util_br() e, além disso,
--      nenhum feriado cadastrado para a empresa (ou global) naquele dia.
--      Todo tipo cadastrado conta como dia sem expediente, inclusive
--      'facultativo' (Carnaval): se a empresa cadastrou, ela não trabalha.
--   3. calendario_somar_horas_uteis(empresa, inicio, horas): o prazo
--      ("8 h úteis a partir de sexta 17h").
--   4. calendario_horas_uteis_entre(empresa, inicio, fim): quanto do prazo já
--      correu (negativo quando fim < inicio).
--
-- Expediente padrão: 08:00–18:00, segunda a sexta, America/Sao_Paulo (o mesmo
-- horário padrão de atendimento do Zapp e da janela da RN-17). Os parâmetros
-- existem para o dono ajustar num lugar só; a API (edge calendario-api) não
-- deixa o chamador trocar o expediente, para todos contarem igual.
--
-- Segurança: SECURITY INVOKER (o RLS de public.feriados vale para quem chama;
-- a edge calendario-api usa a service_role e escolhe a empresa pelo pedido
-- assinado). EXECUTE só para authenticated e service_role.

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
