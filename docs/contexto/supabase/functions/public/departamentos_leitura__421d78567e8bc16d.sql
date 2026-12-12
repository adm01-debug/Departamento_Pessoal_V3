CREATE OR REPLACE FUNCTION public.departamentos_leitura(p_empresa_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'departamento_id', d.id, 'empresa_id', d.empresa_id, 'nome', d.nome,
           'departamento_pai_id', d.departamento_pai_id, 'responsavel_id', d.responsavel_id,
           'ativo', coalesce(d.ativo, true), 'atualizado_em', d.updated_at)
         ORDER BY d.nome, d.id), '[]'::jsonb)
    FROM public.departamentos d
   WHERE p_empresa_id IS NULL OR d.empresa_id = p_empresa_id;
$function$
