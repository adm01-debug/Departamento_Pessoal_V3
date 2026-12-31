CREATE OR REPLACE FUNCTION public.fn_representante_fora_da_clt()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM public.colaboradores c WHERE c.id = NEW.colaborador_id AND c.tipo_contrato::text = 'representante') THEN
    RAISE EXCEPTION 'Representante comercial não tem ponto, férias nem lançamento na folha.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$function$
