CREATE OR REPLACE FUNCTION public.folha_liquidos_negativos(p_folha_id uuid)
 RETURNS TABLE(colaborador_id uuid, nome text, valor_liquido numeric, causas jsonb, decisao text, decidido_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_empresa uuid;
BEGIN
  SELECT f.empresa_id INTO v_empresa FROM public.folhas_pagamento AS f WHERE f.id = p_folha_id;
  IF v_empresa IS NULL OR NOT public.pode_gerir_rh(v_empresa) THEN
    RAISE EXCEPTION 'Sem permissão para esta folha.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT i.colaborador_id, c.nome_completo::text, i.total_liquido,
         coalesce((SELECT jsonb_agg(jsonb_build_object('descricao', e ->> 'descricao', 'valor', (e ->> 'valor')::numeric)
                                    ORDER BY (e ->> 'valor')::numeric DESC)
                     FROM jsonb_array_elements(
                       CASE jsonb_typeof(i.detalhes -> 'detalheEventos')
                         WHEN 'array' THEN i.detalhes -> 'detalheEventos' ELSE '[]'::jsonb END) AS e
                    WHERE e ->> 'tipo' = 'desconto'
                      AND e ->> 'codigo' NOT IN ('5000', '5001', '1054', '1055', '5018', '5019')
                      AND (e ->> 'valor')::numeric > 0), '[]'::jsonb),
         d.decisao, d.decidido_em
    FROM public.folha_itens AS i
    JOIN public.colaboradores AS c ON c.id = i.colaborador_id
    LEFT JOIN LATERAL (
      SELECT n.decisao, n.decidido_em FROM public.folha_liquido_negativo AS n
       WHERE n.folha_id = i.folha_id AND n.colaborador_id = i.colaborador_id
         AND n.valor_liquido = round(i.total_liquido, 2)
       ORDER BY n.decidido_em DESC LIMIT 1) AS d ON true
   WHERE i.folha_id = p_folha_id AND round(i.total_liquido, 2) < 0
   ORDER BY i.total_liquido;
END;
$function$
