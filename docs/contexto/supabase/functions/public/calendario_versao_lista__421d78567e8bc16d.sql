CREATE OR REPLACE FUNCTION public.calendario_versao_lista(p_empresa_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT md5(coalesce(string_agg(
           concat_ws('|', f.id, f.data, f.descricao, f.tipo, f.uf, f.cidade, f.empresa_id),
           ';' ORDER BY f.data, f.id), ''))
    FROM public.feriados f
   WHERE f.empresa_id IS NULL
      OR (p_empresa_id IS NOT NULL AND f.empresa_id = p_empresa_id);
$function$
