CREATE OR REPLACE FUNCTION public.cargos_leitura(p_empresa_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'cargo_id', g.id, 'empresa_id', g.empresa_id, 'nome', g.nome, 'cbo', g.cbo,
           'nivel', g.nivel_hierarquico, 'departamento_id', g.departamento_id,
           'ativo', coalesce(g.ativo, true), 'atualizado_em', g.updated_at)
         ORDER BY g.nome, g.id), '[]'::jsonb)
    FROM public.cargos g
   WHERE p_empresa_id IS NULL OR g.empresa_id = p_empresa_id OR g.empresa_id IS NULL;
$function$
