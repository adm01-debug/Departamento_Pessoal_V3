CREATE OR REPLACE FUNCTION public.calendario_somar_horas_uteis(p_empresa_id uuid, p_inicio timestamp with time zone, p_horas numeric, p_expediente_inicio time without time zone DEFAULT '08:00:00'::time without time zone, p_expediente_fim time without time zone DEFAULT '18:00:00'::time without time zone, p_fuso text DEFAULT 'America/Sao_Paulo'::text, p_uf text DEFAULT NULL::text, p_cidade text DEFAULT NULL::text)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
$function$
