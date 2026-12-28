CREATE OR REPLACE FUNCTION public.promo_colaboradores_publicos()
 RETURNS TABLE(nome text, email text, cargo text, departamento text, status text, data_admissao date, gestor_nome text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(NULLIF(btrim(c.nome_social), ''), c.nome_completo), 
         -- so e-mail da empresa: o pessoal nao sai
         (SELECT e FROM unnest(ARRAY[lower(btrim(c.email_corporativo)), lower(btrim(c.email))]) WITH ORDINALITY x(e, n)
           WHERE e LIKE '%@promobrindes.com.br' ORDER BY n LIMIT 1), c.cargo, c.departamento,
         c.status::text, c.data_admissao, COALESCE(NULLIF(btrim(g.nome_social), ''), g.nome_completo)
    FROM public.colaboradores c
    LEFT JOIN public.colaboradores g ON g.id = c.supervisor_id
   WHERE c.status <> 'desligado';
$function$
