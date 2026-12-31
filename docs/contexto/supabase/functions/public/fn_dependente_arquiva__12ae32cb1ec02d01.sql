CREATE OR REPLACE FUNCTION public.fn_dependente_arquiva()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  -- em cascata, quando sai o cadastro da pessoa, a linha vai junto e a trilha a guarda inteira
  IF pg_trigger_depth() > 1 THEN RETURN OLD; END IF;
  UPDATE public.dependentes SET arquivado_em = now(), arquivado_por = public.quem_pediu() WHERE id = OLD.id AND arquivado_em IS NULL;
  RETURN NULL;
END
$function$
