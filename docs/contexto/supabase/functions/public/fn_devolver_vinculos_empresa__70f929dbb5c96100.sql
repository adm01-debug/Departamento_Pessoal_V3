CREATE OR REPLACE FUNCTION public.fn_devolver_vinculos_empresa(p_empresa_id uuid, p_arquivado_em timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_devolvidos integer;
BEGIN
  -- Volta com o mesmo id e a mesma data. A empresa so volta a ser a principal de quem ficou sem
  -- nenhuma: cada pessoa tem no maximo uma.
  WITH pendentes AS (
    SELECT a.* FROM public.user_empresas_arquivo a
      JOIN auth.users u ON u.id = a.user_id
     WHERE a.empresa_id = p_empresa_id AND a.arquivado_em = p_arquivado_em AND a.devolvido_em IS NULL
       AND (u.banned_until IS NULL OR u.banned_until <= now())
       AND NOT EXISTS (SELECT 1 FROM public.colaboradores c
                        WHERE c.user_id = a.user_id AND c.empresa_id = a.empresa_id AND c.status = 'desligado')
  ), voltaram AS (
    INSERT INTO public.user_empresas (id, user_id, empresa_id, is_default, created_at)
    SELECT p.vinculo_id, p.user_id, p.empresa_id,
           coalesce(p.is_default, false) AND NOT EXISTS (
             SELECT 1 FROM public.user_empresas e WHERE e.user_id = p.user_id AND e.is_default),
           p.vinculo_criado_em
      FROM pendentes p
    ON CONFLICT DO NOTHING
    RETURNING id
  )
  UPDATE public.user_empresas_arquivo a
     SET devolvido_em = now(), devolvido_por = auth.uid()
    FROM voltaram v
   WHERE a.vinculo_id = v.id AND a.empresa_id = p_empresa_id AND a.arquivado_em = p_arquivado_em;
  GET DIAGNOSTICS v_devolvidos = ROW_COUNT;
  RETURN v_devolvidos;
END
$function$
