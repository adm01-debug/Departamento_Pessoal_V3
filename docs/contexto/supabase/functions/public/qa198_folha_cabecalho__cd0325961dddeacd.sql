CREATE OR REPLACE FUNCTION public.qa198_folha_cabecalho(p_empresa_id uuid, p_competencia text, p_tipo text, p_payload jsonb, p_expected_version integer, p_folha_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  _id uuid;
  _version int;
BEGIN
  IF p_empresa_id IS NULL
     OR p_competencia !~ '^\d{4}-(0[1-9]|1[0-2])$'
     OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'qa198: argumentos invalidos para o cabecalho da folha';
  END IF;

  -- Serializa recálculos da mesma (empresa, competencia, tipo).
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_empresa_id::text || ':' || p_competencia || ':' || p_tipo, 0)
  );

  IF p_folha_id IS NULL THEN
    INSERT INTO public.folhas_pagamento (
      empresa_id, competencia, tipo, status,
      total_proventos, total_descontos, total_liquido, total_fgts,
      total_colaboradores, data_calculo, version, metadata
    )
    VALUES (
      p_empresa_id, p_competencia, p_tipo, 'calculada',
      COALESCE((p_payload->>'total_proventos')::numeric, 0),
      COALESCE((p_payload->>'total_descontos')::numeric, 0),
      COALESCE((p_payload->>'total_liquido')::numeric, 0),
      COALESCE((p_payload->>'total_fgts')::numeric, 0),
      COALESCE((p_payload->>'total_colaboradores')::int, 0),
      COALESCE((p_payload->>'data_calculo')::timestamptz, now()),
      1,
      jsonb_build_object('qa198_gravacao_completa', false)
    )
    ON CONFLICT (empresa_id, competencia, tipo) DO NOTHING
    RETURNING id, version INTO _id, _version;

    IF _id IS NULL THEN
      -- Outra execucao criou a folha entre a leitura da edge e este insert.
      RAISE EXCEPTION 'qa198_version_conflict';
    END IF;
    RETURN jsonb_build_object('id', _id, 'version', _version, 'criada', true);
  END IF;

  UPDATE public.folhas_pagamento SET
    status = 'calculada',
    total_proventos = COALESCE((p_payload->>'total_proventos')::numeric, total_proventos),
    total_descontos = COALESCE((p_payload->>'total_descontos')::numeric, total_descontos),
    total_liquido = COALESCE((p_payload->>'total_liquido')::numeric, total_liquido),
    total_fgts = COALESCE((p_payload->>'total_fgts')::numeric, total_fgts),
    total_colaboradores = COALESCE((p_payload->>'total_colaboradores')::int, total_colaboradores),
    data_calculo = COALESCE((p_payload->>'data_calculo')::timestamptz, now()),
    updated_at = now(),
    version = version + 1,
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('qa198_gravacao_completa', false)
  WHERE id = p_folha_id
    AND empresa_id = p_empresa_id
    AND version = p_expected_version
  RETURNING id, version INTO _id, _version;

  IF _id IS NULL THEN
    RAISE EXCEPTION 'qa198_version_conflict';
  END IF;

  RETURN jsonb_build_object('id', _id, 'version', _version, 'criada', false);
END
$function$
