CREATE OR REPLACE FUNCTION public.sou_esta_pessoa(_colaborador_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.colaboradores p
                  WHERE p.id = _colaborador_id
                    AND public.identidade_e_minha(p.user_id, p.cpf, ARRAY[p.email, p.email_corporativo, p.email_pessoal]::text[]))
$function$
