CREATE OR REPLACE FUNCTION public.comissao_percentual_vigente(_empresa_id uuid, _papel text DEFAULT 'padrao'::text)
 RETURNS TABLE(percentual numeric, origem text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  -- autorizacao: quem tem sessao so le a propria empresa.
  IF auth.uid() IS NOT NULL AND NOT public.pertence_a_empresa(_empresa_id) THEN
    RAISE EXCEPTION 'empresa fora do escopo do solicitante'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH papel AS (
    SELECT nullif(p.valor, '')::numeric AS v
      FROM public.parametros_sistema p
     WHERE p.empresa_id = _empresa_id
       AND p.nome = 'comissao.percentual.' || lower(coalesce(_papel, 'padrao'))
  ), padrao AS (
    SELECT nullif(p.valor, '')::numeric AS v
      FROM public.parametros_sistema p
     WHERE p.empresa_id = _empresa_id
       AND p.nome = 'comissao.percentual_padrao'
  )
  SELECT coalesce((SELECT v FROM papel), (SELECT v FROM padrao), 4)::numeric AS percentual,
         CASE
           WHEN (SELECT v FROM papel) IS NOT NULL THEN 'papel'
           WHEN (SELECT v FROM padrao) IS NOT NULL THEN 'padrao_empresa'
           ELSE 'padrao_sistema'
         END AS origem;
END;
$function$
