-- fix(ponto): a distancia da batida passa a ser conferida no servidor.
--
-- Causa (arquivo:linha do defeito): src/services/pontoService.ts:86-90 calcula
-- `dentroRaio` no navegador (haversine em JS) e envia o booleano pronto em
-- `p_dentro_raio`. A funcao public.registrar_batida_ponto
-- (supabase/migrations/20260924220000_p0_secdef_authz_remediation.sql:420-475)
-- GRAVA o valor recebido na coluna batidas_ponto.dentro_raio e nunca recalcula
-- a partir de latitude/longitude. Quem chama a RPC direto, ou adultera o app,
-- envia p_dentro_raio = true com coordenadas quaisquer e a batida entra como
-- "dentro do raio" sem nenhuma checagem do lado do servidor.
--
-- Correcao: o servidor recalcula. Regras, na ordem:
--   1. empresa sem config ou com exige_geolocalizacao = false -> dentro_raio = true
--      (nao se pune o que a empresa nao exige);
--   2. empresa exige geolocalizacao e a batida veio sem coordenadas ->
--      dentro_raio = false (o cliente nao consegue "escolher" pular a checagem);
--   3. local de trabalho do colaborador sem coordenada cadastrada -> dentro_raio
--      = true e aviso em conformidade_ponto_logs (falha de cadastro, nao do
--      colaborador);
--   4. caso normal -> haversine entre o local de trabalho e a coordenada da
--      batida, comparado com configuracoes_ponto.raio_maximo_metros.
-- O parametro p_dentro_raio continua na assinatura (compatibilidade de codigo e
-- de permissoes) e passa a ser ignorado no calculo.

CREATE OR REPLACE FUNCTION public.ponto_distancia_metros(
  p_lat1 numeric, p_lon1 numeric, p_lat2 numeric, p_lon2 numeric
) RETURNS numeric
LANGUAGE sql IMMUTABLE
SET search_path TO 'public'
AS $function$
  -- Haversine, mesma formula do cliente, em metros.
  SELECT 6371000 * 2 * asin(sqrt(
    power(sin(radians(p_lat2 - p_lat1) / 2), 2)
    + cos(radians(p_lat1)) * cos(radians(p_lat2))
      * power(sin(radians(p_lon2 - p_lon1) / 2), 2)
  ));
$function$;

REVOKE ALL ON FUNCTION public.ponto_distancia_metros(numeric, numeric, numeric, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ponto_distancia_metros(numeric, numeric, numeric, numeric) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.registrar_batida_ponto(p_colaborador_id uuid, p_empresa_id uuid, p_data date, p_hora time without time zone, p_tipo text, p_origem text DEFAULT 'web'::text, p_latitude numeric DEFAULT NULL::numeric, p_longitude numeric DEFAULT NULL::numeric, p_precisao_metros integer DEFAULT NULL::integer, p_dispositivo_id text DEFAULT 'web-browser'::text, p_dentro_raio boolean DEFAULT true, p_timezone text DEFAULT 'America/Sao_Paulo'::text, p_hash_integridade text DEFAULT NULL::text, p_foto_biometria_url text DEFAULT NULL::text, p_metadata jsonb DEFAULT NULL::jsonb)
 RETURNS batidas_ponto
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ordem integer;
  v_batida public.batidas_ponto;
  v_real_empresa_id uuid;
  v_config public.configuracoes_ponto;
  v_local public.locais_trabalho;
  v_local_id uuid;
  v_dentro boolean := true;
  v_distancia numeric;
BEGIN
  SELECT empresa_id, local_trabalho_id INTO v_real_empresa_id, v_local_id
    FROM public.colaboradores WHERE id = p_colaborador_id;
  IF v_real_empresa_id IS NULL OR v_real_empresa_id <> p_empresa_id THEN
    RAISE EXCEPTION 'Empresa informada nao corresponde ao colaborador';
  END IF;

  IF NOT (public.sou_o_colaborador(p_colaborador_id)
          OR public.pode_gerir_rh(p_empresa_id)
          OR public.pode_gerir_pessoas(p_empresa_id)) THEN
    RAISE EXCEPTION 'Sem permissao para registrar ponto deste colaborador';
  END IF;

  -- Geofence conferido aqui, nunca confiando em p_dentro_raio.
  SELECT * INTO v_config FROM public.configuracoes_ponto WHERE empresa_id = p_empresa_id LIMIT 1;

  IF COALESCE(v_config.exige_geolocalizacao, false) THEN
    IF p_latitude IS NULL OR p_longitude IS NULL THEN
      v_dentro := false;
    ELSE
      SELECT * INTO v_local FROM public.locais_trabalho WHERE id = v_local_id;

      IF v_local.id IS NULL OR v_local.latitude IS NULL OR v_local.longitude IS NULL THEN
        INSERT INTO public.conformidade_ponto_logs (empresa_id, tipo_alerta, descricao, severidade)
        VALUES (p_empresa_id, 'geofencing',
                'Local de trabalho do colaborador sem coordenada cadastrada; geofence nao pode ser conferido.',
                'media');
      ELSE
        v_distancia := public.ponto_distancia_metros(
          v_local.latitude, v_local.longitude, p_latitude, p_longitude);
        v_dentro := v_distancia <= COALESCE(v_config.raio_maximo_metros, 200);
      END IF;
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtext(p_colaborador_id::text || p_data::text)
  );

  SELECT COALESCE(MAX(ordem), 0) + 1
    INTO v_ordem
    FROM public.batidas_ponto
   WHERE colaborador_id = p_colaborador_id
     AND data = p_data;

  INSERT INTO public.batidas_ponto (
    colaborador_id, empresa_id, data, hora, ordem, tipo, origem,
    latitude, longitude, precisao_metros, dispositivo_id,
    dentro_raio, timezone, hash_integridade, audit_sha256,
    audit_conformidade, foto_biometria_url, metadata
  ) VALUES (
    p_colaborador_id, p_empresa_id, p_data, p_hora, v_ordem, p_tipo, p_origem,
    p_latitude, p_longitude, p_precisao_metros, p_dispositivo_id,
    v_dentro, p_timezone, p_hash_integridade, p_hash_integridade,
    true, p_foto_biometria_url, p_metadata
  )
  RETURNING * INTO v_batida;

  RETURN v_batida;
END;
$function$;

REVOKE ALL ON FUNCTION public.registrar_batida_ponto(uuid, uuid, date, time without time zone, text, text, numeric, numeric, integer, text, boolean, text, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrar_batida_ponto(uuid, uuid, date, time without time zone, text, text, numeric, numeric, integer, text, boolean, text, text, text, jsonb) TO authenticated, service_role;
