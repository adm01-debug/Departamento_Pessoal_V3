CREATE OR REPLACE FUNCTION public.identidade_e_minha(_conta uuid, _cpf text, _emails text[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  WITH eu AS (SELECT c.cpf, c.email, c.email_corporativo, c.email_pessoal FROM public.colaboradores c WHERE c.user_id = public.quem_pediu()),
       meus AS (SELECT lower(btrim(x.e)) AS e
                  FROM (SELECT u.email::text AS e FROM auth.users u WHERE u.id = public.quem_pediu()
                        UNION ALL SELECT unnest(ARRAY[eu.email, eu.email_corporativo, eu.email_pessoal]::text[]) FROM eu) x
                 WHERE btrim(x.e) <> '')
  SELECT public.quem_pediu() IS NOT NULL
     AND (COALESCE(_conta = public.quem_pediu(), false)
          OR EXISTS (SELECT 1 FROM eu WHERE regexp_replace(eu.cpf, '\D', '', 'g') = NULLIF(regexp_replace(_cpf, '\D', '', 'g'), ''))
          OR EXISTS (SELECT 1 FROM unnest(_emails) d JOIN meus ON meus.e = lower(btrim(d))))
$function$
