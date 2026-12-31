CREATE OR REPLACE FUNCTION public.calendario_feriados(p_empresa_id uuid, p_de date, p_ate date, p_uf text DEFAULT NULL::text, p_cidade text DEFAULT NULL::text)
 RETURNS TABLE(data date, descricao text, tipo text, uf text, cidade text, origem text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
$function$
