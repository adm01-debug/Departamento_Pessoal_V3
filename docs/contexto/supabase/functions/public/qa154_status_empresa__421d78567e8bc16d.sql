CREATE OR REPLACE FUNCTION public.qa154_status_empresa(p_empresa_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT jsonb_build_object(
    'ativa', COALESCE(e.ativa, true),
    'encerrada', e.encerrada_em IS NOT NULL,
    'encerrada_em', e.encerrada_em,
    'encerrada_motivo', e.encerrada_motivo
  )
  FROM public.empresas e
  WHERE e.id = p_empresa_id
    -- Visibilidade: administrador ou usuario que tenha QUALQUER vinculo em
    -- user_empresas. Nao pode ser o vinculo DA PROPRIA empresa: encerrar
    -- revoga todos eles, e a empresa encerrada responderia vazio.
    AND (
      public.is_admin(auth.uid())
      OR auth.uid() IS NULL
      OR EXISTS (
        SELECT 1 FROM public.user_empresas ue WHERE ue.user_id = auth.uid()
      )
    );
$function$
