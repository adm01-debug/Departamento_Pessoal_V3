-- Resgatado de volume Docker orfao (esquema 5f975ac4ba36); NAO e migration.
-- Itens: FUNCTION:registrar_batida_ponto_legado
-- Bancos de origem (exemplos): 6b0105dc87d6/postgres (+0)

CREATE FUNCTION public.registrar_batida_ponto_legado(p_colaborador_id uuid, p_empresa_id uuid, p_data date, p_hora time without time zone, p_tipo text, p_origem text DEFAULT 'web'::text, p_latitude numeric DEFAULT NULL::numeric, p_longitude numeric DEFAULT NULL::numeric, p_precisao_metros integer DEFAULT NULL::integer, p_dispositivo_id text DEFAULT 'web-browser'::text, p_dentro_raio boolean DEFAULT true, p_timezone text DEFAULT 'America/Sao_Paulo'::text, p_hash_integridade text DEFAULT NULL::text, p_foto_biometria_url text DEFAULT NULL::text, p_metadata jsonb DEFAULT NULL::jsonb) RETURNS public.batidas_ponto
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_batida public.batidas_ponto;
BEGIN
  INSERT INTO public.batidas_ponto (colaborador_id, empresa_id, data, hora, ordem, tipo, origem,
    latitude, longitude, precisao_metros, dispositivo_id, dentro_raio, timezone, hash_integridade)
  VALUES (p_colaborador_id, p_empresa_id, p_data, p_hora, 1, p_tipo, p_origem,
    p_latitude, p_longitude, p_precisao_metros, p_dispositivo_id, p_dentro_raio, p_timezone, p_hash_integridade)
  RETURNING * INTO v_batida;
  RETURN v_batida;
END; $$;
