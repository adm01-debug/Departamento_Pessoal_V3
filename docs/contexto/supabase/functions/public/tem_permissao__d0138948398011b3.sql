CREATE OR REPLACE FUNCTION public.tem_permissao(_user_id uuid, _recurso text, _acao text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT (
      _user_id = auth.uid()
      OR current_setting('role', true) = 'service_role'
    )
    AND EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.permissions p
        ON p.role = ur.role
       AND p.resource = _recurso
       AND p.action = _acao
      WHERE ur.user_id = _user_id
        AND p.allowed
    );
$function$
