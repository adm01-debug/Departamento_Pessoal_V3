CREATE OR REPLACE FUNCTION public.qa198_folha_itens(p_folha_id uuid, p_itens jsonb, p_remover uuid[] DEFAULT '{}'::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  _n int;
  _removidos int := 0;
BEGIN
  IF p_folha_id IS NULL
     OR jsonb_typeof(p_itens) <> 'array'
     OR jsonb_array_length(p_itens) > 1000 THEN
    RAISE EXCEPTION 'qa198: lote de itens invalido';
  END IF;

  IF jsonb_array_length(p_itens) > 0 THEN
    INSERT INTO public.folha_itens (
      folha_id, colaborador_id, salario_base,
      total_proventos, total_descontos, total_liquido,
      fgts_mes, inss_mes, irrf_mes, detalhes
    )
    SELECT
      p_folha_id,
      (item->>'colaborador_id')::uuid,
      COALESCE((item->>'salario_base')::numeric, 0),
      COALESCE((item->>'total_proventos')::numeric, 0),
      COALESCE((item->>'total_descontos')::numeric, 0),
      COALESCE((item->>'total_liquido')::numeric, 0),
      COALESCE((item->>'fgts_mes')::numeric, 0),
      COALESCE((item->>'inss_mes')::numeric, 0),
      COALESCE((item->>'irrf_mes')::numeric, 0),
      COALESCE(item->'detalhes', '{}'::jsonb)
    FROM jsonb_array_elements(p_itens) AS item
    ON CONFLICT (folha_id, colaborador_id) DO UPDATE SET
      salario_base = EXCLUDED.salario_base,
      total_proventos = EXCLUDED.total_proventos,
      total_descontos = EXCLUDED.total_descontos,
      total_liquido = EXCLUDED.total_liquido,
      fgts_mes = EXCLUDED.fgts_mes,
      inss_mes = EXCLUDED.inss_mes,
      irrf_mes = EXCLUDED.irrf_mes,
      detalhes = EXCLUDED.detalhes;
    GET DIAGNOSTICS _n = ROW_COUNT;
  END IF;

  IF array_length(p_remover, 1) IS NOT NULL THEN
    DELETE FROM public.folha_itens
     WHERE folha_id = p_folha_id
       AND colaborador_id = ANY(p_remover);
    GET DIAGNOSTICS _removidos = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object('gravados', COALESCE(_n, 0), 'removidos', _removidos);
END
$function$
