CREATE OR REPLACE FUNCTION public.fn_relogio_confirma_lancamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM public.batidas_ponto b WHERE b.colaborador_id = NEW.colaborador_id AND b.data = NEW.data AND b.hora = NEW.hora
                AND b.tipo = NEW.tipo AND b.desconsiderada_em IS NULL AND b.origem IS DISTINCT FROM 'relogio') THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END
$function$
