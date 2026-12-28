CREATE OR REPLACE FUNCTION public.ponto_rep_marcacoes_do_dia(_colaborador_id uuid, _data date)
 RETURNS TABLE(dispositivo_id uuid, hora time without time zone, tipo text, ordem integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT d.dispositivo_id, NULLIF(m.value ->> 'hora', '')::time, p.tipo, p.ordem
    FROM public.ponto_rep_funcionarios f
    JOIN public.ponto_rep_dias d
      ON d.dispositivo_id = f.dispositivo_id AND d.funcionario_codigo = f.codigo
     AND d.data BETWEEN _data - 1 AND _data + 1
   CROSS JOIN LATERAL jsonb_array_elements(d.marcacoes) m
   CROSS JOIN LATERAL public.ponto_rep_posicao_para_batida(m.value ->> 'pos') p
   WHERE f.colaborador_id = _colaborador_id
     AND NULLIF(m.value ->> 'hora', '') IS NOT NULL
     AND COALESCE(NULLIF(m.value ->> 'data', '')::date, d.data) = _data;
$function$
