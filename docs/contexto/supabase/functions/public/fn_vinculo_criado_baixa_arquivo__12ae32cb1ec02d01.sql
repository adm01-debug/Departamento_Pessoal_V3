CREATE OR REPLACE FUNCTION public.fn_vinculo_criado_baixa_arquivo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  UPDATE public.user_empresas_arquivo
     SET devolvido_em = now(), devolvido_por = auth.uid()
   WHERE user_id = NEW.user_id AND empresa_id = NEW.empresa_id AND devolvido_em IS NULL;
  RETURN NULL;
END
$function$
