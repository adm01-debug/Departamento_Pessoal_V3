CREATE OR REPLACE FUNCTION public.fn_legado_people_hub_protege()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'o arquivo do banco antigo nao se apaga' USING ERRCODE = '42501';
  END IF;
  -- So a ligacao com a pessoa pode ser preenchida, uma vez.
  IF to_jsonb(NEW) - 'colaborador_id' IS DISTINCT FROM to_jsonb(OLD) - 'colaborador_id'
     OR (OLD.colaborador_id IS NOT NULL AND NEW.colaborador_id IS DISTINCT FROM OLD.colaborador_id) THEN
    RAISE EXCEPTION 'a linha original do banco antigo nao muda' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
