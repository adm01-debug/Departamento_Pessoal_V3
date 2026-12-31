CREATE OR REPLACE FUNCTION public.candidatos_das_minhas_vagas(_empresa_id uuid)
 RETURNS TABLE(candidato_id uuid, nome text, resumo text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT DISTINCT c.id, c.nome, c.resumo_para_gestor
    FROM public.vagas v
    JOIN public.candidaturas k ON k.vaga_id = v.id
    JOIN public.candidatos c ON c.id = k.candidato_id
   WHERE v.empresa_id = _empresa_id AND public.vejo_candidatos_da_vaga(v.id)
$function$
