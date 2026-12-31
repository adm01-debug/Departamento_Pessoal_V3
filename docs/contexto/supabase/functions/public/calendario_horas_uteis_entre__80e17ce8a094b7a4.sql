CREATE OR REPLACE FUNCTION public.calendario_horas_uteis_entre(p_empresa_id uuid, p_inicio timestamp with time zone, p_fim timestamp with time zone, p_expediente_inicio time without time zone DEFAULT '08:00:00'::time without time zone, p_expediente_fim time without time zone DEFAULT '18:00:00'::time without time zone, p_fuso text DEFAULT 'America/Sao_Paulo'::text, p_uf text DEFAULT NULL::text, p_cidade text DEFAULT NULL::text)
 RETURNS numeric
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
$function$
