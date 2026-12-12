CREATE OR REPLACE FUNCTION public.dp_mcp_config_chave_sensivel(p_chave text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT lower(coalesce(btrim(p_chave), ''))
         ~ '(token|key|secret|password|senha|pwd|bearer|credential|credencial|url)'
$function$
