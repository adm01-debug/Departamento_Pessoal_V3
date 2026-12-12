CREATE OR REPLACE FUNCTION public.colaboradores_leitura(p_empresa_id uuid DEFAULT NULL::uuid, p_desde timestamp with time zone DEFAULT NULL::timestamp with time zone, p_apos_id uuid DEFAULT NULL::uuid, p_limite integer DEFAULT 200, p_ids uuid[] DEFAULT NULL::uuid[], p_apenas_ativos boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT coalesce(jsonb_agg(x.item ORDER BY x.updated_at, x.id), '[]'::jsonb)
    FROM (
      SELECT c.id, c.updated_at,
             public.colaborador_contrato(c) || jsonb_build_object('atualizado_em', c.updated_at) AS item
        FROM public.colaboradores c
       WHERE (p_empresa_id IS NULL OR c.empresa_id = p_empresa_id)
         AND (p_ids IS NULL OR c.id = ANY (p_ids))
         AND (NOT coalesce(p_apenas_ativos, false) OR c.status::text IN ('ativo', 'ferias', 'afastado'))
         AND (p_desde IS NULL
              OR (c.updated_at, c.id) > (p_desde, coalesce(p_apos_id, '00000000-0000-0000-0000-000000000000'::uuid)))
       ORDER BY c.updated_at, c.id
       LIMIT least(greatest(coalesce(p_limite, 200), 1), 500)
    ) x;
$function$
