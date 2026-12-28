CREATE OR REPLACE FUNCTION public.fn_colaboradores_conferencia_protege()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP <> 'UPDATE' OR OLD.situacao <> 'pendente'
     OR (NEW.id, NEW.empresa_id, NEW.colaborador_id, NEW.campo, NEW.valores, NEW.aberta_em)
        IS DISTINCT FROM (OLD.id, OLD.empresa_id, OLD.colaborador_id, OLD.campo, OLD.valores, OLD.aberta_em) THEN
    RAISE EXCEPTION 'conferencia registrada nao muda nem se apaga: abra outra' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
